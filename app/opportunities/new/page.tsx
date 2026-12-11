import Link from "next/link";
import { OpportunityForm } from "@/components/opportunity-form";
import { createOpportunityAction } from "@/lib/actions/opportunity";

export default function NewOpportunityPage() {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Add Opportunity</h1>
          <p className="text-sm text-neutral-600">
            Save an internship, job, hackathon, or competition to track.
          </p>
        </div>
        <Link href="/opportunities" className="text-sm text-neutral-600 hover:underline">
          Back to list
        </Link>
      </div>

      <OpportunityForm
        action={createOpportunityAction}
        submitLabel="Create Opportunity"
        cancelHref="/opportunities"
      />
    </div>
  );
}
