import { Injectable, NestMiddleware, ConflictException } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import Redis from 'ioredis';
@Injectable()
export class IdempotencyMiddleware implements NestMiddleware {
  private redis = new Redis(process.env.REDIS_URL ?? 'redis://localhost:6379');
  async use(req: Request, _res: Response, next: NextFunction) {
    if (req.method !== 'POST') return next();
    const key = req.headers['idempotency-key'] as string | undefined;
    if (!key) return next();
    const set = await this.redis.set('idem:' + req.path + ':' + key, '1', 'EX', 600, 'NX');
    if (!set) throw new ConflictException({ code: 'DUPLICATE_REQUEST', message: 'Duplicate submission blocked' });
    next();
  }
}
