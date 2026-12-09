import { createSite, type SiteContent } from "@homepage-kit/kit";
import content from "./generated/content.json";

export default createSite(content as unknown as SiteContent);
