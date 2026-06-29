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
      <Head />
      <Preview>{previewText}</Preview>
      <Tailwind>
        <Body className="bg-black my-auto mx-auto font-sans py-10">
          <Container className="border border-[#222222] rounded-none my-[40px] mx-auto p-[40px] w-[465px] bg-black">
            <Heading className="text-white text-[24px] font-black uppercase tracking-tighter text-center p-0 my-[10px] mx-0">
              THE ARCHIVES
            </Heading>
            <Text className="text-white text-[16px] leading-[24px] font-bold uppercase tracking-widest text-center mb-8">
              {title}
            </Text>
            <Text className="text-[#a3a3a3] text-[14px] leading-[24px] mb-8">
              {description}
            </Text>
            <Section className="text-center mt-[32px] mb-[32px]">
              <Button
                className="bg-white text-black text-[12px] font-bold uppercase tracking-widest no-underline text-center px-6 py-4 border border-white"
                href={actionUrl}
              >
                {actionText}
              </Button>
            </Section>
            <Text className="text-[#525252] text-[12px] leading-[24px] mt-8 text-center">
              If you didn't request this email, you can safely ignore it.
            </Text>
          </Container>
        </Body>
      </Tailwind>
    </Html>
  );
};

export default AuthEmail;
