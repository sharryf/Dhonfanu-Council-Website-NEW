import type { Metadata } from "next";
import { getContext, getLocale } from "@/lib/site";
import { getDict } from "@/lib/i18n";
import { PageHeader } from "@/components/site/PageHeader";
import { TrackRequest } from "@/components/site/TrackRequest";

export async function generateMetadata(): Promise<Metadata> {
  const t = getDict(await getLocale());
  return { title: t.request.trackTitle };
}

/** Check a service request by reference number + phone. The reference may arrive in the address (?ref=); the phone never does. */
export default async function TrackPage({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  const { t } = await getContext();
  const ref = ((await searchParams).ref ?? "").slice(0, 30);
  return (
    <>
      <PageHeader
        title={t.request.trackTitle}
        subtitle={t.request.trackSubtitle}
        homeLabel={t.nav.home}
        crumbs={[{ href: "/services", label: t.nav.services }, { label: t.request.trackTitle }]}
      />
      <div className="container-page mt-8 max-w-2xl">
        <TrackRequest t={t.request} defaultReference={ref} />
      </div>
    </>
  );
}
