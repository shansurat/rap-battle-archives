import { Suspense } from "react";
import { redirect } from "next/navigation";

interface LeaguesSlugPageProps {
  params: Promise<{
    slug: string;
  }>;
}

export default function LeaguesSlugPage({ params }: LeaguesSlugPageProps) {
  return (
    <Suspense fallback={null}>
      <LeaguesRedirect params={params} />
    </Suspense>
  );
}

async function LeaguesRedirect({ params }: LeaguesSlugPageProps) {
  const { slug } = await params;
  redirect(`/league/${slug}`);
  return null;
}
