import { Suspense } from "react";
import ProvidersClient from "./ProvidersClient";

export default function ProvidersPage() {
  return (
    <Suspense fallback={null}>
      <ProvidersClient />
    </Suspense>
  );
}
