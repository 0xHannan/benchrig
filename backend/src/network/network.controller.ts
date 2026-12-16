import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { Readable } from 'stream';

const DEFAULT_BYTES = 26_214_400; // 25 MiB
const MAX_BYTES = 52_428_800; // 50 MiB
const CHUNK_SIZE = 65_536; // 64 KiB
const ZERO_CHUNK = Buffer.alloc(CHUNK_SIZE);

@Controller('network')
export class NetworkController {
  @Get('ping')
  @HttpCode(HttpStatus.NO_CONTENT)
  ping(@Res({ passthrough: true }) res: Response) {
    res.setHeader('Cache-Control', 'no-store');
  }

  @Get('down')
  download(@Query('bytes') bytesParam: string | undefined, @Res() res: Response) {
    const parsed = bytesParam !== undefined ? parseInt(bytesParam, 10) : NaN;
    const requested = Number.isFinite(parsed) && parsed >= 0 ? parsed : DEFAULT_BYTES;
    const totalBytes = Math.min(requested, MAX_BYTES);

    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Length', String(totalBytes));
    res.setHeader('Cache-Control', 'no-store');

    let remaining = totalBytes;
    const stream = new Readable({
      read() {
        if (remaining <= 0) {
          this.push(null);
          return;
        }
        const size = Math.min(CHUNK_SIZE, remaining);
        remaining -= size;
        this.push(size === CHUNK_SIZE ? ZERO_CHUNK : ZERO_CHUNK.subarray(0, size));
      },
    });

    stream.pipe(res);
  }

  @Post('up')
  @HttpCode(HttpStatus.OK)
  async upload(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    res.setHeader('Cache-Control', 'no-store');

    if (Buffer.isBuffer(req.body)) {
      return { received: req.body.byteLength };
    }
    if (typeof req.body === 'string') {
      return { received: Buffer.byteLength(req.body) };
    }
    if (req.body && typeof req.body === 'object' && Object.keys(req.body).length > 0) {
      return { received: Buffer.byteLength(JSON.stringify(req.body)) };
    }

    const received = await new Promise<number>((resolve, reject) => {
      let total = 0;
      req.on('data', (chunk: Buffer | string) => {
        total += typeof chunk === 'string' ? Buffer.byteLength(chunk) : chunk.byteLength;
      });
      req.on('end', () => resolve(total));
      req.on('error', reject);
    });

    return { received };
  }

  @Get('meta')
  meta(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    res.setHeader('Cache-Control', 'no-store');
    const forwarded = req.headers['x-forwarded-for'];
    const ip =
      (typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : undefined) ||
      req.ip ||
      req.socket?.remoteAddress ||
      '127.0.0.1';

    return {
      colo: 'local',
      ip,
      country: 'local',
      city: 'BenchRig API',
    };
  }
}
