import { createApp } from './app.js';

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    console.error(`Missing environment variable ${name}. See .env.example.`);
    process.exit(1);
  }
  return value;
}

const port = Number(process.env.PORT ?? 4000);

createApp({
  jwtSecret: requireEnv('JWT_SECRET'),
  demoEmail: requireEnv('DEMO_EMAIL'),
  demoPassword: requireEnv('DEMO_PASSWORD'),
  clientOrigin: requireEnv('CLIENT_ORIGIN'),
}).listen(port, (error) => {
  if (error) throw error;
  console.info(`Server running on http://localhost:${port}`);
});
