import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { JwtService } from '@nestjs/jwt';
import { Repository } from 'typeorm';
import { ConflictException, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { User } from './entities/user.entity';

describe('Auth', () => {
  let service: AuthService;
  let controller: AuthController;
  let userRepository: jest.Mocked<Repository<User>>;
  let jwtService: jest.Mocked<JwtService>;

  beforeEach(async () => {
    const mockUserRepository = {
      find: jest.fn(),
      findOne: jest.fn(),
      save: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      findOneOrFail: jest.fn(),
    };

    const mockJwtService = {
      sign: jest.fn(),
      verify: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        AuthService,
        {
          provide: getRepositoryToken(User),
          useValue: mockUserRepository,
        },
        {
          provide: JwtService,
          useValue: mockJwtService,
        },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    controller = module.get<AuthController>(AuthController);
    userRepository = module.get(getRepositoryToken(User));
    jwtService = module.get(JwtService);
  });

  describe('register', () => {
    it('should register a new user and return id, email, created_at', async () => {
      const registerDto = { email: 'test@example.com', password: 'password123' };
      const now = new Date();
      const savedUser: Partial<User> = {
        id: 'uuid-1234',
        email: 'test@example.com',
        passwordHash: 'hashed',
        createdAt: now,
      };

      userRepository.findOne.mockResolvedValue(null);
      userRepository.create.mockReturnValue(savedUser as User);
      userRepository.save.mockResolvedValue(savedUser as User);

      const result = await service.register(registerDto);

      expect(userRepository.findOne).toHaveBeenCalledWith({ where: { email: registerDto.email } });
      expect(userRepository.create).toHaveBeenCalled();
      expect(userRepository.save).toHaveBeenCalled();
      expect(result).toEqual({
        id: 'uuid-1234',
        email: 'test@example.com',
        created_at: now.toISOString(),
      });
    });

    it('should throw ConflictException if email already exists', async () => {
      const registerDto = { email: 'existing@example.com', password: 'password123' };
      userRepository.findOne.mockResolvedValue({ id: 'existing-id', email: 'existing@example.com' } as User);

      await expect(service.register(registerDto)).rejects.toThrow(ConflictException);
      expect(userRepository.save).not.toHaveBeenCalled();
    });
  });

  describe('login', () => {
    it('should return access_token on valid credentials', async () => {
      const loginDto = { email: 'test@example.com', password: 'password123' };
      const hashedPassword = await bcrypt.hash('password123', 10);
      const user: Partial<User> = {
        id: 'uuid-1234',
        email: 'test@example.com',
        passwordHash: hashedPassword,
      };

      userRepository.findOne.mockResolvedValue(user as User);
      jwtService.sign.mockReturnValue('signed-jwt-token');

      const result = await service.login(loginDto);

      expect(userRepository.findOne).toHaveBeenCalledWith({ where: { email: loginDto.email } });
      expect(jwtService.sign).toHaveBeenCalledWith({ sub: 'uuid-1234', email: 'test@example.com' });
      expect(result).toEqual({ access_token: 'signed-jwt-token' });
    });

    it('should throw UnauthorizedException if user not found', async () => {
      const loginDto = { email: 'nonexistent@example.com', password: 'password123' };
      userRepository.findOne.mockResolvedValue(null);

      await expect(service.login(loginDto)).rejects.toThrow(UnauthorizedException);
      expect(jwtService.sign).not.toHaveBeenCalled();
    });

    it('should throw UnauthorizedException if password is incorrect', async () => {
      const loginDto = { email: 'test@example.com', password: 'wrongpassword' };
      const hashedPassword = await bcrypt.hash('correctpassword', 10);
      const user: Partial<User> = {
        id: 'uuid-1234',
        email: 'test@example.com',
        passwordHash: hashedPassword,
      };

      userRepository.findOne.mockResolvedValue(user as User);

      await expect(service.login(loginDto)).rejects.toThrow(UnauthorizedException);
      expect(jwtService.sign).not.toHaveBeenCalled();
    });
  });

  describe('AuthController', () => {
    it('should call authService.register and return result', async () => {
      const registerDto = { email: 'test@example.com', password: 'password123' };
      const expected = { id: 'uuid-1234', email: 'test@example.com', created_at: new Date().toISOString() };
      jest.spyOn(service, 'register').mockResolvedValue(expected);

      const result = await controller.register(registerDto);
      expect(service.register).toHaveBeenCalledWith(registerDto);
      expect(result).toEqual(expected);
    });

    it('should call authService.login and return access_token', async () => {
      const loginDto = { email: 'test@example.com', password: 'password123' };
      const expected = { access_token: 'jwt-token' };
      jest.spyOn(service, 'login').mockResolvedValue(expected);

      const result = await controller.login(loginDto);
      expect(service.login).toHaveBeenCalledWith(loginDto);
      expect(result).toEqual(expected);
    });
  });
});
