import type { Metadata } from "next";
import { Phone } from "lucide-react";
import { prisma } from "@/lib/db";
import { getContext, getLocale, getPageContent } from "@/lib/site";
import { getDict, pick } from "@/lib/i18n";
import { telHref } from "@/lib/format";
import { Icon } from "@/components/Icon";
import { PageHeader } from "@/components/site/PageHeader";
import { MapEmbed } from "@/components/site/MapEmbed";
import { IslandStats } from "@/components/site/IslandStats";
import { ScrollRow } from "@/components/site/ScrollRow";
import { PhotoSlideshow } from "@/components/site/PhotoSlideshow";

export async function generateMetadata(): Promise<Metadata> {
  const t = getDict(await getLocale());
  return { title: t.about.title, description: t.about.subtitle };
}

export default async function AboutPage() {
  const { locale, t, site } = await getContext();
  const [intro, history, hanifaru, badge, stats, facilities, photos] = await Promise.all([
    getPageContent("about.intro"),
    getPageContent("about.history"),
    getPageContent("about.hanifaru"),
    getPageContent("about.hanifaru.badge"),
    prisma.islandStat.findMany({ orderBy: [{ order: "asc" }, { id: "asc" }] }),
    prisma.facility.findMany({ orderBy: [{ order: "asc" }, { id: "asc" }] }),
    prisma.pagePhoto.findMany({ where: { pageKey: { in: ["about.intro", "about.history"] } }, orderBy: [{ order: "asc" }, { id: "asc" }] }),
  ]);

  /** A block's slideshow photos; without any, its older single image or the illustration. */
  const photosFor = (key: string, imageUrl: string | undefined, fallback: string) => {
    const own = photos.filter((p) => p.pageKey === key).map((p) => ({ url: p.url, caption: pick(locale, p.captionEn, p.captionDv) }));
    return own.length ? own : [{ url: imageUrl || fallback, caption: "" }];
  };
  const slideLabels = {
    region: t.about.photos,
    pause: t.about.pauseSlideshow,
    play: t.about.playSlideshow,
    photo: t.about.photo,
  };

  const blocks = [
    { content: intro, fallbackImage: "/images/aerial.svg" },
    { content: history, fallbackImage: "/images/harbor.svg" },
  ].filter((b) => b.content && pick(locale, b.content.bodyEn, b.content.bodyDv));

  return (
    <>
      <PageHeader title={t.about.title} subtitle={t.about.subtitle} homeLabel={t.nav.home} crumbs={[{ label: t.nav.about }]} />

      <div className="container-page mt-8 grid gap-12">
        {blocks.map((b, i) => (
          <section key={b.content!.key} className="card grid overflow-hidden lg:grid-cols-2">
            <div className={`relative aspect-[4/3] sm:aspect-[16/10] lg:aspect-auto lg:min-h-80 ${i % 2 === 1 ? "lg:order-2" : ""}`}>
              <PhotoSlideshow photos={photosFor(b.content!.key, b.content!.imageUrl, b.fallbackImage)} eager={i === 0} labels={slideLabels} />
            </div>
            <div className="p-6 sm:p-10">
              <h2 className="section-title" dir="auto">
                {pick(locale, b.content!.titleEn, b.content!.titleDv)}
              </h2>
              <div className="prose-civic mt-3 whitespace-pre-line" dir="auto">
                {pick(locale, b.content!.bodyEn, b.content!.bodyDv)}
              </div>
            </div>
          </section>
        ))}

        <IslandStats stats={stats} locale={locale} t={t} />
      </div>

      {/* Hanifaru Bay band */}
      {hanifaru && pick(locale, hanifaru.bodyEn, hanifaru.bodyDv) && (
        <section className="navy-pattern mt-12 text-white">
          <div className="container-page grid items-center gap-8 py-12 lg:grid-cols-2 lg:py-16">
            <div>
              <p className="badge-aqua mb-3">{pick(locale, badge?.titleEn, badge?.titleDv) || t.about.unesco}</p>
              <h2 className="text-2xl font-bold sm:text-3xl" dir="auto">
                {pick(locale, hanifaru.titleEn, hanifaru.titleDv)}
              </h2>
              <div className="font-read mt-4 whitespace-pre-line text-sm leading-loose text-white/80 sm:text-base" dir="auto">
                {pick(locale, hanifaru.bodyEn, hanifaru.bodyDv)}
              </div>
            </div>
            <img
              src={hanifaru.imageUrl || "/images/manta.svg"}
              alt=""
              loading="lazy"
              className="aspect-[16/10] w-full rounded-2xl object-cover shadow-lift ring-1 ring-white/10"
            />
          </div>
        </section>
      )}

      <div className="container-page mt-12 grid gap-12">
        {facilities.length > 0 && (
          <section aria-labelledby="facilities-heading" className="min-w-0">
            <ScrollRow
              prevLabel={t.common.previous}
              nextLabel={t.common.next}
              header={
                <>
                  <h2 id="facilities-heading" className="section-title">
                    {t.about.facilities}
                  </h2>
                  <p className="mt-1 text-sm text-navy/60">{t.about.facilitiesHint}</p>
                </>
              }
            >
              {facilities.map((f, i) => (
                <li
                  key={f.id}
                  className="card group flex w-[78%] shrink-0 snap-center flex-col first:snap-start last:snap-end overflow-hidden border border-transparent transition sm:w-[55%] lg:w-[27%] duration-200 hover:-translate-y-1 hover:border-teal motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                >
                  {f.photoUrl ? (
                    <div className="relative aspect-[16/10]">
                      <img src={f.photoUrl} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
                      <span className="absolute -bottom-5 start-4 flex size-11 items-center justify-center rounded-xl bg-teal text-white ring-[3px] ring-white">
                        <Icon name={f.icon} className="size-5" />
                      </span>
                    </div>
                  ) : (
                    // No photo yet: the icon on a panel of the same size keeps the cards even.
                    <div className={`flex aspect-[16/10] items-center justify-center text-aqua ${i % 2 ? "bg-teal" : "navy-pattern"}`}>
                      <Icon name={f.icon} className="size-12" />
                    </div>
                  )}
                  <div className="flex flex-1 flex-col px-5 pb-5 pt-8">
                    <h3 className="font-bold text-navy" dir="auto">
                      {pick(locale, f.nameEn, f.nameDv)}
                    </h3>
                    <p className="mt-1 text-sm text-navy/65" dir="auto">
                      {pick(locale, f.descriptionEn, f.descriptionDv)}
                    </p>
                    {f.phone && (
                      <div className="mt-auto pt-4">
                        <a
                          href={telHref(f.phone)}
                          className="inline-flex items-center gap-1.5 rounded-full bg-aqua-soft px-3.5 py-1.5 text-sm font-semibold text-teal transition-colors hover:bg-teal hover:text-white"
                        >
                          <Phone className="size-3.5" aria-hidden="true" />
                          <bdi dir="ltr">{f.phone}</bdi>
                        </a>
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ScrollRow>
          </section>
        )}

        <section aria-labelledby="location-heading">
          <h2 id="location-heading" className="section-title mb-6">
            {t.about.location}
          </h2>
          <MapEmbed
            lat={site.mapLat}
            lng={site.mapLng}
            zoom={Math.max(site.mapZoom - 2, 3)}
            title={t.about.location}
            openLabel={t.contact.openMap}
          />
        </section>
      </div>
    </>
  );
}
