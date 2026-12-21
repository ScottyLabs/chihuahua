import { createFileRoute, Link } from "@tanstack/react-router";

import { AdminOnly } from "@/components/AdminOnly";
import { PageSkeleton } from "@/components/PageSkeleton";
import { AddPrizeForm } from "@/components/prizes/AddPrizeForm";
import { SendAllButton } from "@/components/prizes/SendAllButton";
import { UploadPrizes } from "@/components/prizes/UploadPrizes";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { $api } from "@/lib/apiClient";
import { formatUsd } from "@/lib/utils";

export const Route = createFileRoute("/prizes/")({
  component: () => (
    <AdminOnly>
      <PrizeView />
    </AdminOnly>
  ),
});

function PrizeView() {
  const { data, isError } = $api.useQuery("get", "/admin/prizes", {});

  if (!data) {
    return isError ? (
      <p role="alert" className="p-6 text-sm text-destructive">
        Could not load prizes. Refresh the page to try again.
      </p>
    ) : (
      <PageSkeleton />
    );
  }

  return (
    <div className="flex flex-col p-6">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">{data.eventName}</p>
          <h1 className="text-2xl font-semibold">Prizes</h1>
        </div>
        <SendAllButton winners={data.prizes.flatMap(({ winners }) => winners)} />
      </div>
      <div className="mb-6 flex flex-col gap-6 lg:flex-row lg:justify-between">
        <AddPrizeForm />
        <UploadPrizes />
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-16">ID</TableHead>
            <TableHead>Prize name</TableHead>
            <TableHead className="text-right">Prize amount</TableHead>
            <TableHead className="pl-10">Winners</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.prizes.length === 0 ? (
            <TableRow>
              <TableCell colSpan={4} className="text-center text-sm text-muted-foreground">
                No prizes yet. Add one above or upload a spreadsheet.
              </TableCell>
            </TableRow>
          ) : (
            data.prizes.map((prize) => (
              <TableRow key={prize.id} className="relative">
                <TableCell className="align-top text-muted-foreground tabular-nums">
                  {prize.id}
                </TableCell>
                <TableCell className="align-top">
                  {/* The link's overlay makes the whole row clickable. */}
                  <Link
                    to="/prizes/$prizeId"
                    params={{ prizeId: String(prize.id) }}
                    className="font-medium underline-offset-4 outline-none after:absolute after:inset-0 hover:underline focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
                  >
                    {prize.name}
                  </Link>
                </TableCell>
                <TableCell className="text-right align-top tabular-nums">
                  {formatUsd(prize.amountCents)}
                </TableCell>
                <TableCell className="pl-10 align-top">
                  {prize.winners.length === 0 ? (
                    <span className="text-muted-foreground">No winners yet</span>
                  ) : (
                    <ul className="flex flex-col gap-1">
                      {prize.winners.map(({ id, email }) => (
                        <li key={id}>{email}</li>
                      ))}
                    </ul>
                  )}
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
}
