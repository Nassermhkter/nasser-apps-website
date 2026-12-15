import { S3Client, HeadObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

function required(name) {
  const value = String(process.env[name] || '').trim();
  if (!value) {
    const error = new Error(`Missing required environment variable: ${name}`);
    error.code = 'R2_NOT_CONFIGURED';
    throw error;
  }
  return value;
}

let client;

export function getR2Config() {
  return {
    bucket: required('R2_BUCKET_NAME'),
    region: String(process.env.R2_REGION || 'auto').trim() || 'auto'
  };
}

export function getR2Client() {
  if (client) return client;
  const endpoint = required('R2_ENDPOINT');
  const accessKeyId = required('R2_ACCESS_KEY_ID');
  const secretAccessKey = required('R2_SECRET_ACCESS_KEY');
  client = new S3Client({
    region: String(process.env.R2_REGION || 'auto').trim() || 'auto',
    endpoint,
    forcePathStyle: true,
    credentials: { accessKeyId, secretAccessKey }
  });
  return client;
}

export async function createR2UploadUrl({ key, contentType }) {
  const { bucket } = getR2Config();
  const command = new (await import('@aws-sdk/client-s3')).PutObjectCommand({
    Bucket: bucket,
    Key: key,
    ContentType: contentType
  });
  return getSignedUrl(getR2Client(), command, { expiresIn: 600 });
}

export async function verifyR2Object(key) {
  const { bucket } = getR2Config();
  const result = await getR2Client().send(new HeadObjectCommand({
    Bucket: bucket,
    Key: key
  }));
  return {
    size: Number(result.ContentLength || 0),
    contentType: result.ContentType || null,
    etag: result.ETag || null
  };
}

export async function createR2DownloadUrl(key, method = 'GET') {
  const { bucket } = getR2Config();
  let command;

  if (method === 'HEAD') {
    command = new HeadObjectCommand({ Bucket: bucket, Key: key });
  } else {
    const { GetObjectCommand } = await import('@aws-sdk/client-s3');
    command = new GetObjectCommand({
      Bucket: bucket,
      Key: key,
      ResponseContentType: 'application/vnd.android.package-archive',
      ResponseContentDisposition: 'attachment'
    });
  }

  return getSignedUrl(getR2Client(), command, { expiresIn: 900 });
}
