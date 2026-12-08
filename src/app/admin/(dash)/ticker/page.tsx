import { getSite } from "@/lib/site";
import { ActionForm } from "@/components/admin/ActionForm";
import { Checkbox, Section } from "@/components/admin/fields";
import { NoticeRows } from "@/components/admin/NoticeRows";
import { AdminHeader } from "@/components/admin/ui";
import { saveTicker } from "../../actions";

export const metadata = { title: "Urgent notice ticker" };

/** One notice per line. Text saved earlier with "|" between notices is split into lines too. */
const lines = (text: string) =>
  text
    .split(/\r?\n|\|/)
    .map((n) => n.trim())
    .join("\n");

export default async function TickerPage() {
  const s = await getSite();
  return (
    <>
      <AdminHeader
        title="Urgent notice ticker"
        description="The scrolling strip under the navigation on every public page. Use it for short, urgent notices such as closures or schedule changes."
      />
      <ActionForm action={saveTicker} submitLabel="Save ticker">
        <Section title="Ticker" description="One row per notice, with its English and Dhivehi text. They scroll across the strip one after another in the visitor's language.">
          <Checkbox label="Show the ticker" name="tickerEnabled" defaultChecked={s.tickerEnabled} hint="Untick to hide it when there is nothing urgent." />
          <NoticeRows en={lines(s.tickerEn)} dv={lines(s.tickerDv)} />
        </Section>
      </ActionForm>
    </>
  );
}
