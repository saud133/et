const url = process.env.HEALTH_URL ?? "http://localhost:4000/api/v1/health";

try {
  const res = await fetch(url);
  const body = await res.json();
  console.log(JSON.stringify(body, null, 2));
  if (!res.ok) process.exit(1);
} catch (err) {
  console.error(`تعذر الوصول إلى ${url}`);
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
}
