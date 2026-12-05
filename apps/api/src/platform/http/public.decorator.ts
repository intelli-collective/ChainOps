import { SetMetadata } from "@nestjs/common";

/** Marker for routes that do not use the API's session authentication. */
export const PUBLIC_ROUTE = "chainops.public-route";
export const Public = (reason: string) => SetMetadata(PUBLIC_ROUTE, reason);
