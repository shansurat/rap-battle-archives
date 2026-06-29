import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Preview,
  Section,
  Text,
  Tailwind,
  Font,
} from "@react-email/components";
import * as React from "react";

interface AuthEmailProps {
  title: string;
  previewText: string;
  actionUrl: string;
  actionText: string;
  description: string;
}

export const AuthEmail = ({
  title,
  previewText,
  actionUrl,
  actionText,
  description,
}: AuthEmailProps) => {
  return (
    <Html>
      <Head>
        <Font
          fontFamily="Geist"
          fallbackFontFamily="Helvetica"
          webFont={{
            url: "https://cdn.jsdelivr.net/npm/geist@1.0.0/dist/fonts/geist-sans/Geist-Regular.woff2",
            format: "woff2",
          }}
          fontWeight={400}
          fontStyle="normal"
        />
        <Font
          fontFamily="Geist"
          fallbackFontFamily="Helvetica"
          webFont={{
            url: "https://cdn.jsdelivr.net/npm/geist@1.0.0/dist/fonts/geist-sans/Geist-Bold.woff2",
            format: "woff2",
          }}
          fontWeight={700}
          fontStyle="normal"
        />
        <Font
          fontFamily="Geist"
          fallbackFontFamily="Helvetica"
          webFont={{
            url: "https://cdn.jsdelivr.net/npm/geist@1.0.0/dist/fonts/geist-sans/Geist-Black.woff2",
            format: "woff2",
          }}
          fontWeight={900}
          fontStyle="normal"
        />
      </Head>
      <Preview>{previewText}</Preview>
      <Tailwind>
        <Body className="bg-black my-auto mx-auto font-sans py-10">
          <Container className="border border-[#222222] rounded-none my-10 mx-auto p-10 max-w-md bg-black">
            <Heading className="text-white text-2xl font-black uppercase tracking-tighter text-center p-0 my-4 mx-0">
              RAP BATTLE ARCHIVES
            </Heading>
            <Text className="text-white text-base leading-6 font-bold uppercase tracking-widest text-center mb-8">
              {title}
            </Text>
            <Text className="text-[#a3a3a3] text-sm leading-6 mb-8 text-center">
              {description}
            </Text>
            <Section className="text-center my-8">
              <Button
                className="bg-white text-black text-xs font-bold uppercase tracking-widest no-underline text-center px-6 py-4 rounded-none"
                href={actionUrl}
              >
                {actionText}
              </Button>
            </Section>
            <Text className="text-[#525252] text-xs leading-6 mt-8 text-center">
              If you didn't request this email, you can safely ignore it.
            </Text>
          </Container>
        </Body>
      </Tailwind>
    </Html>
  );
};

export default AuthEmail;
