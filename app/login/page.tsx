import { AuthPageContainer } from "@/components/auth-page-container";

interface LoginPageProps {
  searchParams: Promise<{ next?: string }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  return <AuthPageContainer mode="login" redirectTo={params.next} />;
}
