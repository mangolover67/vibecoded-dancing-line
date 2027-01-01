export async function saveLevel(name: string, level: unknown) {
  const res = await fetch(`/api/levels/${name}`, {
    method: "POST",
    body: JSON.stringify(level),
  });
  if (!res.ok) throw new Error("save failed");
}

export async function loadLevel(name: string) {
  const res = await fetch(`/api/levels/${name}`);
  if (!res.ok) throw new Error("level not found");
  return res.json();
}