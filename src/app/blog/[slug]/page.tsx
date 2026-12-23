import { PostCta, PostMeta } from "@/components/blog-ui";
import { Footer } from "@/components/footer";
import { Navbar } from "@/components/navbar";
import { DocTitle } from "@/components/page-prefs";
import { SiteShell } from "@/components/site-shell";
import { blogPosts, getPost, type BlogBlock } from "@/lib/blog";
import { jsonLdScript, SITE_NAME, SITE_URL, SHARE_IMAGE, SHARE_TWITTER } from "@/lib/seo";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

type Params = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return blogPosts.map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) return {};
  const url = `/blog/${post.slug}`;
  return {
    title: `${post.title} | SalesRescue`,
    description: post.description,
    keywords: post.keywords,
    alternates: { canonical: url },
    openGraph: {
      images: [SHARE_IMAGE],
      type: "article",
      url,
      title: post.title,
      description: post.description,
      publishedTime: post.published,
      modifiedTime: post.updated ?? post.published,
    },
    twitter: { ...SHARE_TWITTER, title: post.title, description: post.description },
  };
}

function Block({ block }: { block: BlogBlock }) {
  switch (block.type) {
    case "h2":
      return <h2 className="mt-10 text-2xl font-semibold leading-snug tracking-tight text-ink">{block.text}</h2>;
    case "p":
      return <p className="mt-4 text-[17px] leading-8 text-ink">{block.text}</p>;
    case "ul":
      return (
        <ul className="mt-4 list-disc space-y-2 pl-6 text-[17px] leading-8 text-ink marker:text-emerald">
          {block.items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      );
    case "ol":
      return (
        <ol className="mt-4 list-decimal space-y-3 pl-6 text-[17px] leading-8 text-ink marker:font-semibold marker:text-emerald">
          {block.items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ol>
      );
    case "tip":
      return (
        <p className="mt-6 rounded-2xl border-l-4 border-emerald bg-[#E7F6EF] px-5 py-4 text-[16px] leading-7 text-ink">
          {block.text}
        </p>
      );
  }
}

export default async function BlogPostPage({ params }: Params) {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) notFound();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.description,
    inLanguage: "bn-BD",
    datePublished: post.published,
    dateModified: post.updated ?? post.published,
    mainEntityOfPage: `${SITE_URL}/blog/${post.slug}`,
    image: `${SITE_URL}/opengraph-image`,
    keywords: post.keywords.join(", "),
    author: { "@type": "Organization", name: SITE_NAME, url: SITE_URL },
    publisher: { "@type": "Organization", name: SITE_NAME, logo: { "@type": "ImageObject", url: `${SITE_URL}/icon.svg` } },
  };

  return (
    <SiteShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(jsonLd) }} />
      <DocTitle bn={`${post.title} | SalesRescue`} en={`${post.titleEn} | SalesRescue`} />
      <Navbar />
      <main id="main" className="bg-ivory px-4 pb-20 pt-28 sm:px-6 sm:pt-36">
        <article className="mx-auto max-w-2xl" lang="bn">
          <PostMeta post={post} />
          <h1 className="mt-3 text-[2rem] font-semibold leading-tight tracking-tight text-ink text-balance sm:text-[2.6rem]">
            {post.title}
          </h1>
          <p className="mt-4 text-lg leading-8 text-muted">{post.description}</p>
          <div className="mt-6 border-t border-line pt-2">
            {post.body.map((block, index) => (
              <Block key={index} block={block} />
            ))}
          </div>
          <PostCta />
        </article>
      </main>
      <Footer />
    </SiteShell>
  );
}
