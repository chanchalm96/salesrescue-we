import { BlogCard, BlogIndexHeader } from "@/components/blog-ui";
import { Footer } from "@/components/footer";
import { Navbar } from "@/components/navbar";
import { DocTitle } from "@/components/page-prefs";
import { SiteShell } from "@/components/site-shell";
import { blogPosts } from "@/lib/blog";
import { jsonLdScript, SITE_NAME, SITE_URL, SHARE_IMAGE, SHARE_TWITTER } from "@/lib/seo";
import type { Metadata } from "next";

const title = "ব্লগ — ফেক অর্ডার, COD রিটার্ন ও কুরিয়ার টিপস | SalesRescue";
const description =
  "বাংলাদেশের অনলাইন বিক্রেতাদের জন্য ফেক অর্ডার কমানো, COD রিটার্ন ঠেকানো, কুরিয়ার ডেলিভারি রেশিও আর অসম্পূর্ণ অর্ডার রিকভারি নিয়ে বাংলা লেখা।";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/blog" },
  openGraph: { images: [SHARE_IMAGE], title, description, url: "/blog", type: "website" },
  twitter: { ...SHARE_TWITTER, title, description },
};

export default function BlogIndexPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Blog",
    name: `${SITE_NAME} ব্লগ`,
    url: `${SITE_URL}/blog`,
    inLanguage: "bn-BD",
    blogPost: blogPosts.map((post) => ({
      "@type": "BlogPosting",
      headline: post.title,
      url: `${SITE_URL}/blog/${post.slug}`,
      datePublished: post.published,
    })),
  };
  return (
    <SiteShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(jsonLd) }} />
      <DocTitle bn={title} en="Blog — fake orders, COD returns and courier tips | SalesRescue" />
      <Navbar />
      <main id="main" className="bg-ivory px-4 pb-20 pt-28 sm:px-6 sm:pt-36">
        <div className="mx-auto max-w-6xl">
          <BlogIndexHeader />
          <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {blogPosts.map((post) => (
              <BlogCard key={post.slug} post={post} />
            ))}
          </div>
        </div>
      </main>
      <Footer />
    </SiteShell>
  );
}
