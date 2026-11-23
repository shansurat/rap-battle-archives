import { redirect } from "next/navigation";

interface LeaguesSlugPageProps {
  params: Promise<{
    slug: string;
  }>;
}

export default async function LeaguesSlugPage({ params }: LeaguesSlugPageProps) {
  const { slug } = await params;
  redirect(`/league/${slug}`);
}
