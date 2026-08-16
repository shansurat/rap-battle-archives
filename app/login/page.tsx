import { Suspense } from "react";
import { AuthPageContainer } from "@/components/auth-page-container";

interface LoginPageProps {
  searchParams: Promise<{ next?: string }>;
}

async function LoginContent({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  return <AuthPageContainer mode="login" redirectTo={params.next} />;
}

export default function LoginPage({ searchParams }: LoginPageProps) {
  return (
    <Suspense fallback={<AuthPageContainer mode="login" />}>
      <LoginContent searchParams={searchParams} />
    </Suspense>
  );
}

