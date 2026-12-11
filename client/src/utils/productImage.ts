import * as Images from "../assets/images";
import { API_BASE_URL } from "./apiBaseUrl";

export function productImageUrl(image: string | null | undefined): string | undefined {
  if (!image) return undefined;
  if (image.startsWith("/uploads/")) return `${API_BASE_URL}${image}`;
  if (/^https?:\/\//.test(image)) return image;
  return Images[image as keyof typeof Images];
}
