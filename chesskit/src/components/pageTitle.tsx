import { SITE_NAME } from "@/brand";
import Head from "next/head";

export const PageTitle = ({ title }: { title: string }) => {
  const pageTitle = `${title} · ${SITE_NAME}`;
  return (
    <Head>
      <title>{pageTitle}</title>
      <meta property="og:title" content={pageTitle} />
    </Head>
  );
};
