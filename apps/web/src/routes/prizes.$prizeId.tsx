import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";

import { AdminOnly } from "@/components/AdminOnly";
import { PageSkeleton } from "@/components/PageSkeleton";
import { AddWinnerForm } from "@/components/prizes/AddWinnerForm";
import { DeletePrizeButton } from "@/components/prizes/DeletePrizeButton";
import { PaymentFormButton } from "@/components/prizes/PaymentFormButton";
import { PrizeAmountField } from "@/components/prizes/PrizeAmountField";
import { RemoveWinnerButton } from "@/components/prizes/RemoveWinnerButton";
import { SendEmailButton } from "@/components/prizes/SendEmailButton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { $api } from "@/lib/apiClient";

export const Route = createFileRoute("/prizes/$prizeId")({
  component: WinnerPage,
});

function WinnerPage() {
  const { prizeId } = Route.useParams();

  return (
    <AdminOnly>
      <div className="flex flex-col items-start p-6">
        <Link
          to="/prizes"
          className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden />
          Back to prizes
        </Link>
        {/* The key clears unsaved input when switching between prizes. */}
        <WinnerView key={prizeId} prizeId={Number(prizeId)} />
      </div>
    </AdminOnly>
  );
}

function WinnerView({ prizeId }: { prizeId: number }) {
  const { data: prize, isError } = $api.useQuery(
    "get",
    "/admin/prizes/{prizeId}",
    { params: { path: { prizeId } } },
    { retry: false },
  );

  // Keep showing the prize if only a later refresh fails.
  if (!prize) {
    return isError ? (
      <p role="alert" className="text-sm text-destructive">
        Could not load this prize. It may have been deleted.
      </p>
    ) : (
      <PageSkeleton />
    );
  }

  return (
    <div className="flex w-full flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <h1 className="min-w-0 text-2xl font-semibold break-words">{prize.name}</h1>
        <DeletePrizeButton prize={prize} />
      </div>
      <PrizeAmountField prizeId={prize.id} amountCents={prize.amountCents} />
      <section className="flex flex-col gap-4">
        <div>
          <h2 className="text-lg font-semibold">Winners</h2>
          <p className="text-sm text-muted-foreground">
            Each email lists every prize that person won, including other prizes.
          </p>
        </div>
        <AddWinnerForm prizeId={prize.id} />
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Email</TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Last emailed</TableHead>
              <TableHead>
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {prize.winners.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} className="text-center text-sm text-muted-foreground">
                  No winners yet. Add one above.
                </TableCell>
              </TableRow>
            ) : (
              prize.winners.map((winner) => (
                <TableRow key={winner.id}>
                  <TableCell>{winner.email}</TableCell>
                  <TableCell>{winner.name}</TableCell>
                  <TableCell>
                    <EmailStatus
                      lastEmailedAt={winner.lastEmailedAt}
                      emailError={winner.emailError}
                    />
                  </TableCell>
                  <TableCell className="space-x-2 text-right">
                    <SendEmailButton email={winner.email} />
                    <PaymentFormButton email={winner.email} />
                    <RemoveWinnerButton
                      prizeId={prize.id}
                      prizeName={prize.name}
                      winnerId={winner.id}
                      email={winner.email}
                    />
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </section>
    </div>
  );
}

const dateTime = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" });

function EmailStatus({
  lastEmailedAt,
  emailError,
}: {
  lastEmailedAt: string | null;
  emailError: string | null;
}) {
  return (
    <div className="flex flex-col">
      {lastEmailedAt ? (
        <span>{dateTime.format(new Date(lastEmailedAt))}</span>
      ) : (
        !emailError && <span className="text-muted-foreground">Not emailed yet</span>
      )}
      {emailError && (
        <span className="text-destructive">
          {lastEmailedAt ? "Latest attempt failed: " : "Failed: "}
          {emailError}
        </span>
      )}
    </div>
  );
}
