import { Suspense } from "react";
import { Workspace } from "@/components/workspace";

export default async function Page(props: PageProps<"/c/[id]">) {
  const { id } = await props.params;
  return (
    <Suspense>
      <Workspace id={id} />
    </Suspense>
  );
}
