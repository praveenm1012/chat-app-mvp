import {
  Injectable,
  ConflictException,
  UnauthorizedException,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { User } from './entities/user.entity';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly jwtService: JwtService,
  ) {}

  async register(registerDto: RegisterDto): Promise<{ id: string; email: string; created_at: string }> {
    this.logger.log(`Register attempt for email: ${registerDto.email}`);
    try {
      const existing = await this.userRepository.findOne({
        where: { email: registerDto.email },
      });
      if (existing) {
        this.logger.warn(`Registration failed — email already in use: ${registerDto.email}`);
        throw new ConflictException('Email already in use');
      }

      const saltRounds = 10;
      const passwordHash = await bcrypt.hash(registerDto.password, saltRounds);

      const user = this.userRepository.create({
        email: registerDto.email,
        passwordHash,
      });

      const saved = await this.userRepository.save(user);
      this.logger.log(`User registered successfully: ${saved.id}`);

      return {
        id: saved.id,
        email: saved.email,
        created_at: saved.createdAt.toISOString(),
      };
    } catch (error) {
      if (error instanceof ConflictException) {
        throw error;
      }
      this.logger.error(`Unexpected error during registration for ${registerDto.email}`, error instanceof Error ? error.stack : String(error));
      throw error;
    }
  }

  async login(loginDto: LoginDto): Promise<{ access_token: string }> {
    this.logger.log(`Login attempt for email: ${loginDto.email}`);
    try {
      const user = await this.userRepository.findOne({
        where: { email: loginDto.email },
      });

      if (!user) {
        this.logger.warn(`Login failed — user not found: ${loginDto.email}`);
        throw new UnauthorizedException('Invalid credentials');
      }

      const passwordValid = await bcrypt.compare(loginDto.password, user.passwordHash);
      if (!passwordValid) {
        this.logger.warn(`Login failed — invalid password for: ${loginDto.email}`);
        throw new UnauthorizedException('Invalid credentials');
      }

      const payload = { sub: user.id, email: user.email };
      const access_token = this.jwtService.sign(payload);
      this.logger.log(`Login successful for user: ${user.id}`);

      return { access_token };
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }
      this.logger.error(`Unexpected error during login for ${loginDto.email}`, error instanceof Error ? error.stack : String(error));
      throw error;
    }
  }
}
