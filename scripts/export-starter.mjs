import { mkdirSync, writeFileSync } from "node:fs";
import { languages, setLanguage } from "../lib/i18n/index.ts";
import { schema } from "../lib/model.ts";
import { template } from "../lib/templates.ts";

mkdirSync(".output", { recursive: true });
for (const language of Object.keys(languages)) {
  setLanguage(language);
  const library = schema.parse(template("starter"));
  writeFileSync(
    `.output/tabora-starter-${language}.json`,
    JSON.stringify(library, null, 2) + "\n",
  );
}
