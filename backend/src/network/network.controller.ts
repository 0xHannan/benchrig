import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  PayloadTooLargeException,
  Post,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import { randomBytes } from 'crypto';
import { Request, Response } from 'express';
import { Readable } from 'stream';

const DEFAULT_BYTES = 26_214_400; // 25 MiB
const MAX_BYTES = 52_428_800; // 50 MiB
const MAX_UPLOAD_BYTES = 55 * 1024 * 1024; // 55 MiB
const CHUNK_SIZE = 65_536; // 64 KiB
const RANDOM_CHUNK = randomBytes(CHUNK_SIZE);

@Controller('network')
export class NetworkController {
  @Get('ping')
  @HttpCode(HttpStatus.NO_CONTENT)
  ping(@Res({ passthrough: true }) res: Response) {
    res.setHeader('Cache-Control', 'no-store');
  }

  @Get('time')
  time(@Res({ passthrough: true }) res: Response) {
    res.setHeader('Cache-Control', 'no-store');
    return { serverTimeMs: Date.now() };
  }

  @Get('down')
  download(
    @Query('bytes') bytesParam: string | undefined,
    @Res() res: Response,
  ) {
    const parsed = bytesParam !== undefined ? parseInt(bytesParam, 10) : NaN;
    const requested =
      Number.isFinite(parsed) && parsed >= 0 ? parsed : DEFAULT_BYTES;
    const totalBytes = Math.min(requested, MAX_BYTES);

    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Encoding', 'identity');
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
        this.push(
          size === CHUNK_SIZE ? RANDOM_CHUNK : RANDOM_CHUNK.subarray(0, size),
        );
      },
    });

    stream.pipe(res);
  }

  @Post('up')
  @HttpCode(HttpStatus.OK)
  async upload(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    res.setHeader('Cache-Control', 'no-store');

    const contentLengthHeader = req.headers['content-length'];
    if (contentLengthHeader) {
      const declared = parseInt(String(contentLengthHeader), 10);
      if (Number.isFinite(declared) && declared > MAX_UPLOAD_BYTES) {
        req.resume();
        throw new PayloadTooLargeException(
          `Upload exceeds maximum size of ${MAX_UPLOAD_BYTES} bytes`,
        );
      }
    }

    if (Buffer.isBuffer(req.body)) {
      if (req.body.byteLength > MAX_UPLOAD_BYTES) {
        throw new PayloadTooLargeException(
          `Upload exceeds maximum size of ${MAX_UPLOAD_BYTES} bytes`,
        );
      }
      return { received: req.body.byteLength };
    }
    if (typeof req.body === 'string') {
      const len = Buffer.byteLength(req.body);
      if (len > MAX_UPLOAD_BYTES) {
        throw new PayloadTooLargeException(
          `Upload exceeds maximum size of ${MAX_UPLOAD_BYTES} bytes`,
        );
      }
      return { received: len };
    }
    if (
      req.body &&
      typeof req.body === 'object' &&
      Object.keys(req.body).length > 0
    ) {
      const len = Buffer.byteLength(JSON.stringify(req.body));
      if (len > MAX_UPLOAD_BYTES) {
        throw new PayloadTooLargeException(
          `Upload exceeds maximum size of ${MAX_UPLOAD_BYTES} bytes`,
        );
      }
      return { received: len };
    }

    const received = await new Promise<number>((resolve, reject) => {
      let total = 0;
      let aborted = false;

      const onData = (chunk: Buffer | string) => {
        if (aborted) return;
        total +=
          typeof chunk === 'string'
            ? Buffer.byteLength(chunk)
            : chunk.byteLength;
        if (total > MAX_UPLOAD_BYTES) {
          aborted = true;
          req.removeListener('data', onData);
          req.resume();
          reject(
            new PayloadTooLargeException(
              `Upload exceeds maximum size of ${MAX_UPLOAD_BYTES} bytes`,
            ),
          );
        }
      };

      req.on('data', onData);
      req.on('end', () => {
        if (!aborted) resolve(total);
      });
      req.on('error', (err) => {
        if (!aborted) reject(err);
      });
    });

    return { received };
  }

  @Get('meta')
  meta(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    res.setHeader('Cache-Control', 'no-store');
    const forwarded = req.headers['x-forwarded-for'];
    const ip =
      (typeof forwarded === 'string'
        ? forwarded.split(',')[0].trim()
        : undefined) ||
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
