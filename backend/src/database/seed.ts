import { Logger } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { DataSource } from 'typeorm';
import { ALL_ENTITIES } from './database.module';
import {
  ArticleCategory,
  AuditLog,
  DiagnosticReport,
  ForumComment,
  ForumPost,
  PostRating,
  SolutionArticle,
  SupportTicket,
  TicketResponse,
  TicketStatus,
  User,
  UserRole,
} from './entities';

const BCRYPT_ROUNDS = 12;

export async function seedDatabase(
  dataSource: DataSource,
  logger = new Logger('DatabaseSeed'),
): Promise<void> {
  const userRepo = dataSource.getRepository(User);
  const postRepo = dataSource.getRepository(ForumPost);
  const commentRepo = dataSource.getRepository(ForumComment);
  const ratingRepo = dataSource.getRepository(PostRating);
  const ticketRepo = dataSource.getRepository(SupportTicket);
  const responseRepo = dataSource.getRepository(TicketResponse);
  const articleRepo = dataSource.getRepository(SolutionArticle);
  const reportRepo = dataSource.getRepository(DiagnosticReport);
  const auditRepo = dataSource.getRepository(AuditLog);

  let admin = await userRepo.findOne({
    where: { email: 'admin@benchrig.dev' },
  });
  if (!admin) {
    admin = await userRepo.save(
      userRepo.create({
        email: 'admin@benchrig.dev',
        passwordHash: await bcrypt.hash('Admin123!', BCRYPT_ROUNDS),
        displayName: 'BenchRig Admin',
        role: UserRole.Admin,
        lastLoginAt: new Date(),
      }),
    );
    logger.log('Seeded admin@benchrig.dev');
  }

  let demoUser = await userRepo.findOne({
    where: { email: 'user@benchrig.dev' },
  });
  if (!demoUser) {
    demoUser = await userRepo.save(
      userRepo.create({
        email: 'user@benchrig.dev',
        passwordHash: await bcrypt.hash('User123!', BCRYPT_ROUNDS),
        displayName: 'Demo User',
        role: UserRole.User,
        lastLoginAt: new Date(),
      }),
    );
    logger.log('Seeded user@benchrig.dev');
  }

  if ((await postRepo.count()) === 0) {
    const post1 = await postRepo.save(
      postRepo.create({
        title: '1000 Hz vs 4000 Hz Mouse Polling Rate Latency Results',
        body: 'Tested a wireless 4K mouse using the BenchRig Polling Rate suite. At 4000 Hz, frame-time variance dropped noticeably on a 240 Hz monitor, though CPU usage rose slightly during rapid flicks.',
        authorId: demoUser.id,
        authorName: demoUser.displayName,
        tags: ['mouse', 'polling-rate', 'latency'],
        avgRating: 5,
        ratingCount: 1,
        commentCount: 2,
      }),
    );

    const post2 = await postRepo.save(
      postRepo.create({
        title: 'Troubleshooting Bufferbloat During Network Speed Tests',
        body: 'If your unloaded ping is 12 ms but loaded latency spikes over 150 ms in the BenchRig Network suite, enabling SQM (CAKE or fq_codel) on your router usually brings loaded jitter under 5 ms.',
        authorId: admin.id,
        authorName: admin.displayName,
        tags: ['network', 'bufferbloat', 'latency'],
        avgRating: 0,
        ratingCount: 0,
        commentCount: 0,
      }),
    );

    const rootComment = await commentRepo.save(
      commentRepo.create({
        postId: post1.id,
        authorId: admin.id,
        authorName: admin.displayName,
        depth: 0,
        body: 'Great data! Did you test on USB 3.0 or a dedicated USB 2.0 root hub?',
      }),
    );

    await commentRepo.save(
      commentRepo.create({
        postId: post1.id,
        authorId: demoUser.id,
        authorName: demoUser.displayName,
        parentCommentId: rootComment.id,
        depth: 1,
        body: 'Used the motherboard USB 2.0 port directly with the included extender.',
      }),
    );

    await ratingRepo.save(
      ratingRepo.create({
        postId: post1.id,
        userId: admin.id,
        stars: 5,
      }),
    );

    logger.log(`Seeded sample forum posts (${post1.id}, ${post2.id})`);
  }

  if ((await ticketRepo.count()) === 0) {
    const ticket1 = await ticketRepo.save(
      ticketRepo.create({
        subject: 'Audio loopback test shows 45ms echo delay on Bluetooth',
        body: 'When running the Audio Echo Latency test with wireless headphones, latency is around 45ms. Is there a recommended wired calibration baseline?',
        authorId: demoUser.id,
        authorName: demoUser.displayName,
        status: TicketStatus.InProgress,
      }),
    );

    await responseRepo.save(
      responseRepo.create({
        ticketId: ticket1.id,
        authorId: admin.id,
        authorName: admin.displayName,
        isStaff: true,
        body: 'Bluetooth A2DP/HFP codecs add 40-150ms of buffering. For hardware baseline testing, please use a 3.5mm or USB-DAC wired headset.',
      }),
    );

    await ticketRepo.save(
      ticketRepo.create({
        subject: 'Exported PDF report missing GPU adapter name on Firefox',
        body: 'In Firefox with privacy.resistFingerprinting enabled, the WebGL renderer string shows generic text.',
        authorId: demoUser.id,
        authorName: demoUser.displayName,
        status: TicketStatus.Open,
      }),
    );

    logger.log('Seeded sample support tickets');
  }

  if ((await articleRepo.count()) === 0) {
    await articleRepo.save([
      articleRepo.create({
        title: 'Diagnosing Mouse Double-Click & Switch Chatter',
        body: 'Mechanical microswitches can develop contact bounce over time, registering two clicks within 5-25 ms. Use the BenchRig Double-Click & Dead-Zone panels to capture sub-30 ms bounce events.',
        category: ArticleCategory.Mouse,
        tags: ['mouse', 'double-click', 'switches'],
        authorId: admin.id,
        authorName: admin.displayName,
        isPublished: true,
      }),
      articleRepo.create({
        title: 'Understanding Keyboard NKRO & Matrix Ghosting',
        body: 'Keyboards wired in a shared row/column matrix without per-key diodes can block or ghost simultaneous keystrokes. Run the Rollover and Ghosting tests while holding WASD + Space + Shift.',
        category: ArticleCategory.Keyboard,
        tags: ['keyboard', 'nkro', 'ghosting'],
        authorId: admin.id,
        authorName: admin.displayName,
        isPublished: true,
      }),
      articleRepo.create({
        title: 'Interpreting Download, Upload, and Jitter Metrics',
        body: 'Consistent throughput with low jitter (< 5 ms) matters more for real-time applications than peak burst bandwidth. Compare local BenchRig API results against edge workers to isolate ISP routing.',
        category: ArticleCategory.Network,
        tags: ['network', 'speed-test', 'jitter'],
        authorId: admin.id,
        authorName: admin.displayName,
        isPublished: true,
      }),
      articleRepo.create({
        title: 'Draft: Calibrating OLED Uniformity Tests',
        body: 'Internal draft covering 5% grey uniformity patterns.',
        category: ArticleCategory.Monitor,
        tags: ['monitor', 'oled'],
        authorId: admin.id,
        authorName: admin.displayName,
        isPublished: false,
      }),
    ]);

    logger.log('Seeded sample solution articles');
  }

  if ((await reportRepo.count()) === 0) {
    await reportRepo.save(
      reportRepo.create({
        ownerId: demoUser.id,
        summary: 'Baseline workstation diagnostic snapshot',
        speed: { downloadMbps: 482.4, uploadMbps: 118.2, pingMs: 11.4, jitterMs: 1.8 },
        click: { cps: 8.6, doubleClickFaults: 0 },
        mousePolling: { avgHz: 1000, peakHz: 1004 },
        typing: { wpm: 92, accuracy: 98.4 },
        refreshRate: { hz: 144 },
        sections: [
          {
            kind: 'network',
            title: 'Network',
            metrics: { Download: '482.4 Mbps', Upload: '118.2 Mbps', Ping: '11.4 ms' },
          },
          {
            kind: 'mouse',
            title: 'Mouse',
            metrics: { Polling: '1000 Hz', CPS: '8.6' },
          },
        ],
      }),
    );

    logger.log('Seeded sample diagnostic report');
  }

  if ((await auditRepo.count()) === 0) {
    await auditRepo.save(
      auditRepo.create({
        actorId: admin.id,
        actorEmail: admin.email,
        actorRole: admin.role,
        action: 'system.seed',
        entityType: 'System',
        metadata: { message: 'Initial idempotent database seed completed' },
      }),
    );
  }
}

async function runCli() {
  const databaseUrl = process.env.DATABASE_URL;
  const dataSource = new DataSource(
    databaseUrl
      ? {
          type: 'postgres',
          url: databaseUrl,
          entities: ALL_ENTITIES,
          synchronize: true,
          ssl:
            process.env.DB_SSL === 'true'
              ? { rejectUnauthorized: false }
              : false,
        }
      : {
          type: 'postgres',
          host: process.env.DB_HOST || 'localhost',
          port: parseInt(process.env.DB_PORT || '5432', 10),
          username: process.env.DB_USERNAME || 'postgres',
          password: process.env.DB_PASSWORD || 'postgres',
          database: process.env.DB_NAME || 'benchrig',
          entities: ALL_ENTITIES,
          synchronize: true,
        },
  );

  await dataSource.initialize();
  try {
    await seedDatabase(dataSource);
  } finally {
    await dataSource.destroy();
  }
}

if (require.main === module) {
  runCli()
    .then(() => {
      console.log('Database seed complete.');
      process.exit(0);
    })
    .catch((err) => {
      console.error('Database seed failed:', err);
      process.exit(1);
    });
}
