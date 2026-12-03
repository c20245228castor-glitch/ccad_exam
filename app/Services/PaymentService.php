<?php

namespace App\Services;

use App\Models\Consumer;
use App\Models\Payment;
use App\Models\User;
use App\Models\WaterBill;
use App\Models\WaterMeter;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class PaymentService
{
    public function indexData(?string $search = null): array
    {
        $startOfDay = now()->startOfDay();
        $startOfTomorrow = $startOfDay->copy()->addDay();

        $paymentStats = Payment::query()
            ->leftJoin('water_bills', 'payments.bill_id', '=', 'water_bills.bill_id')
            ->selectRaw('COUNT(*) AS total')
            ->selectRaw('COALESCE(SUM(amount_paid), 0) AS amount_paid')
            ->selectRaw(
                'COUNT(DISTINCT CASE WHEN water_bills.status = ? THEN payments.bill_id END) AS unique_bills',
                ['paid']
            )
            ->selectRaw(
                'COUNT(CASE WHEN payment_date >= ? AND payment_date < ? THEN 1 END) AS recent',
                [$startOfDay, $startOfTomorrow]
            )
            ->first();

        return [
            'payments' => $this->paginate($search, 10),
            'paymentMethods' => Payment::METHODS,
            'stats' => [
                'total' => (int) $paymentStats->total,
                'amount_paid' => $paymentStats->amount_paid,
                'unique_bills' => (int) $paymentStats->unique_bills,
                'recent' => (int) $paymentStats->recent,
            ],
            'bills' => WaterBill::query()
                ->where(function ($query) {
                    $query->where('status', 'unpaid')
                        ->orWhereHas('payments');
                })
                ->select([
                    'bill_id',
                    'meter_id',
                    'billing_date',
                    'total_water_bill',
                    'credit_applied',
                    'status',
                ])
                ->withSum('payments', 'amount_paid')
                ->with([
                    'waterMeter:meter_id,consumer_id,meter_serial', // CORRECT
                    'waterMeter.consumer:consumer_id,consumer_name,account_number', // CORRECT
                ])
                ->orderBy('bill_id')
                ->get(),
            'paymentDateNow' => now()->format('Y-m-d\TH:i'),
            'filter' => [
                'search' => $search ?? '',
            ],
        ];
    }

    public function findOrFail(int $id): Payment
    {
        return Payment::with('waterBill')->findOrFail($id);
    }

    public function paginate(
        ?string $search = null,
        int $perPage = 10
    ): LengthAwarePaginator {
        return Payment::query()
            ->with(['waterBill' => function ($query) {
                $query->select(['bill_id', 'meter_id', 'total_water_bill', 'credit_applied'])
                    ->withSum('payments', 'amount_paid')
                    ->with([
                        'waterMeter:meter_id,consumer_id,meter_serial',
                        'waterMeter.consumer:consumer_id,consumer_name',
                    ]);
            }])
            ->when($search, function ($query, $search) {
                $query->where('payment_reference', 'like', "%{$search}%");
            })
            ->paginate($perPage)
            ->withQueryString()
            ->through(function (Payment $payment) {
                $paymentDate = $payment->payment_date->timezone(config('app.timezone'));

                return [
                    ...$payment->toArray(),
                    'payment_date' => $paymentDate->format('d M Y, h:i A'),
                    'payment_date_input' => $paymentDate->format('Y-m-d\TH:i'),
                ];
            });
    }

    public function sanitizeData(array $data): array
    {
        if (isset($data['bill_id'])) {
            $data['bill_id'] = (int) $data['bill_id'];
        }

        if (isset($data['amount_paid'])) {
            $data['amount_paid'] = trim(strip_tags((string) $data['amount_paid']));
        }

        if (isset($data['payment_date'])) {
            $data['payment_date'] = Carbon::createFromFormat(
                'Y-m-d\TH:i',
                trim(strip_tags((string) $data['payment_date'])),
                config('app.timezone')
            )->format('Y-m-d H:i:s');
        }

        return $data;
    }

    public function create(array $data): Payment
    {
        $data = $this->sanitizeData($data);
        unset($data['payment_reference']);

        return DB::transaction(function () use ($data) {
            $bill = WaterBill::query()->whereKey($data['bill_id'])
                ->lockForUpdate()
                ->firstOrFail();

            return $this->recordPayment($bill, $data);
        });
    }

    public function payForConsumer(User $user, int $billId, array $data): Payment
    {
        return DB::transaction(function () use ($user, $billId, $data) {
            $bill = WaterBill::query()
                ->whereKey($billId)
                ->whereHas(
                    'waterMeter',
                    fn ($query) => $query->where('consumer_id', $user->consumer_id)
                )
                ->lockForUpdate()
                ->firstOrFail();

            return $this->recordPayment($bill, [
                ...$data,
                'bill_id' => $bill->getKey(),
                'payment_date' => now()->format('Y-m-d H:i:s'),
            ]);
        });
    }

    private function recordPayment(WaterBill $bill, array $data): Payment
    {
        if ($bill->status === 'paid') {
            throw ValidationException::withMessages([
                'bill_id' => 'This bill has already been paid.',
            ]);
        }

        $bill = $this->syncPenalty($bill);
        $amountPaid = round((float) $data['amount_paid'], 2);
        $amountDue = (float) $bill->amount_due;

        if ($amountPaid <= 0) {
            throw ValidationException::withMessages([
                'amount_paid' => 'The payment amount must be greater than 0.',
            ]);
        }

        $consumer = $this->lockConsumerForBill($bill);
        $change = round(max(0, $amountPaid - $amountDue), 2);
        $consumer->account_credit = round((float) $consumer->account_credit + $change, 2);
        $consumer->save();
        $data['amount_paid'] = $amountPaid;

        $data['payment_reference'] = 'PENDING-'.Str::ulid();
        $data['payment_method'] ??= 'cash';
        $payment = Payment::create($data);

        $bill->update([
            'status' => $amountPaid >= $amountDue ? 'paid' : 'unpaid',
        ]);
        $payment->update([
            'payment_reference' => 'PAY-'
                .str_pad((string) $bill->getKey(), 6, '0', STR_PAD_LEFT)
                .'-'
                .str_pad((string) $payment->getKey(), 6, '0', STR_PAD_LEFT),
        ]);

        return $payment->refresh();
    }

    private function lockConsumerForBill(WaterBill $bill): Consumer
    {
        $meter = WaterMeter::query()
            ->whereKey($bill->meter_id)
            ->lockForUpdate()
            ->firstOrFail();

        return Consumer::query()
            ->whereKey($meter->consumer_id)
            ->lockForUpdate()
            ->firstOrFail();
    }

    private function syncPenalty(WaterBill $bill): WaterBill
    {
        if ($bill->status === 'paid') {
            return $bill;
        }

        $storedPenalty = (float) $bill->getRawOriginal('penalty_fee');
        $currentPenalty = $bill->current_penalty_fee;

        if ($currentPenalty <= $storedPenalty) {
            return $bill;
        }

        $baseWaterCharge = max(
            0,
            (float) $bill->total_water_bill - $storedPenalty
        );
        $bill->update([
            'penalty_fee' => $currentPenalty,
            'total_water_bill' => round($baseWaterCharge + $currentPenalty, 2),
        ]);

        return $bill->refresh();
    }
}
