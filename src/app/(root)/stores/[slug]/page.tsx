import StoreProfileClient from "@/components/store/StoreProfileClient";

export default async function StoreProfilePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <StoreProfileClient slug={slug} />;
}
