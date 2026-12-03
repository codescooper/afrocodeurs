/**
 * Images de couverture : seules les images téléversées sur la plateforme
 * (`POST /api/upload`) sont acceptées. Une URL arbitraire permettrait d'afficher
 * une image hébergée ailleurs (pistage des lecteurs, contenu remplacé après
 * modération, lien mort).
 */

const UPLOAD_PATH = /^\/uploads\/\d{4}\/\d{2}\/[0-9a-f-]{36}\.(?:jpg|png|webp|gif)$/i;

function trimSlash(value: string | undefined): string | undefined {
  return value?.trim().replace(/\/$/, "") || undefined;
}

/** Préfixes publics sous lesquels `saveImage` range les fichiers. */
function uploadBases(): string[] {
  const bases = [trimSlash(process.env.NEXT_PUBLIC_SITE_URL) ?? "http://localhost:3000"];
  const s3Public = trimSlash(process.env.S3_PUBLIC_URL);
  const s3Endpoint = trimSlash(process.env.S3_ENDPOINT);
  const bucket = process.env.S3_BUCKET?.trim();
  if (s3Public) bases.push(s3Public);
  if (s3Endpoint && bucket) bases.push(`${s3Endpoint}/${bucket}`);
  return bases;
}

/** Vrai si l'URL désigne une image téléversée sur AfroCodeurs. */
export function isUploadedImageUrl(raw: string): boolean {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return false;
  if (url.search || url.hash || url.username || url.password) return false;
  return uploadBases().some((base) => {
    let baseUrl: URL;
    try {
      baseUrl = new URL(base);
    } catch {
      return false;
    }
    if (url.origin !== baseUrl.origin) return false;
    const basePath = baseUrl.pathname.replace(/\/$/, "");
    if (!url.pathname.startsWith(`${basePath}/`)) return false;
    return UPLOAD_PATH.test(url.pathname.slice(basePath.length));
  });
}

export const COVER_URL_ERROR =
  "L’image de couverture doit être téléversée sur AfroCodeurs (JPEG, PNG, WebP ou GIF).";
