import { bygges } from "../../proeve.mjs";

export default {
  layout: "layouts/opskrift.njk",
  permalink: ({ page }) => (bygges(`/${page.fileSlug}/`) ? `/${page.fileSlug}/` : false),
};
