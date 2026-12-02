import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Logger } from '@nestjs/common';
import { Redis } from 'ioredis';
import { RateLimiterRedis } from 'rate-limiter-flexible';
import { DomainException } from '../errors/domain.exception.js';
import type { NextFunction, Request, Response } from 'express';

/** Redis-backed shared rate limiter for horizontally scaled API instances. */
@Injectable()
export class RedisRateLimitService implements OnModuleDestroy {
  private readonly logger = new Logger(RedisRateLimitService.name);
  private readonly redis: Redis;
  private readonly limiter: RateLimiterRedis;
  private readonly authLimiters = new Map<string, RateLimiterRedis>();
  /** Creates one Redis connection and a bounded request limiter. */
  constructor(config: ConfigService) {
    this.redis = new Redis(config.getOrThrow<string>('REDIS_URL'), {
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
      lazyConnect: true,
    });
    this.redis.on('error', () =>
      this.logger.error('Redis rate limiter connection error'),
    );
    this.limiter = new RateLimiterRedis({
      storeClient: this.redis,
      keyPrefix: 'accessloop:http',
      points: config.getOrThrow<number>('THROTTLE_LIMIT'),
      duration: Math.ceil(config.getOrThrow<number>('THROTTLE_TTL_MS') / 1000),
      blockDuration: 1,
    });
  }
  /** Express middleware; use authenticated user ids as keys after auth is added. */
  middleware(request: Request, response: Response, next: NextFunction): void {
    const key = request.ip || request.socket.remoteAddress || 'unknown';
    void this.limiter
      .consume(key)
      .then(() => next())
      .catch(() => {
        response.status(429).json({
          error: {
            code: 'RATE_LIMITED',
            message: 'Too many requests.',
            requestId:
              (request as Request & { requestId?: string }).requestId ??
              'unavailable',
          },
        });
      });
  }
  /** Applies a fixed-name auth limiter shared across application instances. */
  async consumeAuth(
    name: 'login-ip' | 'login-email' | 'register' | 'refresh' | 'password',
    key: string,
    points: number,
    durationSeconds: number,
  ): Promise<void> {
    let limiter = this.authLimiters.get(name);
    if (!limiter) {
      limiter = new RateLimiterRedis({
        storeClient: this.redis,
        keyPrefix: `accessloop:auth:${name}`,
        points,
        duration: durationSeconds,
        blockDuration: durationSeconds,
      });
      this.authLimiters.set(name, limiter);
    }
    try {
      await limiter.consume(key);
    } catch {
      throw new DomainException('RATE_LIMITED', 'Too many requests.', 429);
    }
  }
  /** Closes Redis during application shutdown. */
  async onModuleDestroy(): Promise<void> {
    await this.redis.quit();
  }
}
