import { appConfig } from "@/lib/app-config";

export function BrandWordmark({ className }: { className?: string }) {
  return (
    <span className={className}>
      <span aria-hidden="true" className="brand-wordmark" />
      <span className="sr-only">{appConfig.name}</span>
    </span>
  );
}
