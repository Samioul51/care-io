import { S3Client } from "@aws-sdk/client-s3";

let client;
let clientFingerprint;

export function getPrivateObjectStorage() {
  const config = {
    region: process.env.S3_REGION,
    bucket: process.env.S3_BUCKET_NAME,
    endpoint: process.env.S3_ENDPOINT || undefined,
    accessKeyId: process.env.S3_ACCESS_KEY_ID,
    secretAccessKey: process.env.S3_SECRET_ACCESS_KEY,
  };

  const missing = Object.entries(config)
    .filter(([key, value]) => key !== "endpoint" && !value)
    .map(([key]) => key);
  if (missing.length) {
    throw new Error(`Private document storage is not configured: ${missing.join(", ")}`);
  }

  const fingerprint = `${config.region}:${config.bucket}:${config.endpoint}:${config.accessKeyId}`;
  if (!client || clientFingerprint !== fingerprint) {
    client = new S3Client({
      region: config.region,
      endpoint: config.endpoint,
      forcePathStyle: process.env.S3_FORCE_PATH_STYLE === "true",
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
    });
    clientFingerprint = fingerprint;
  }

  return { client, bucket: config.bucket };
}
