import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import AppLayout from '@/layouts/app-layout';
import { formatAppDate } from '@/lib/utils';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, useForm } from '@inertiajs/react';
import { FormEvent, useState } from 'react';

type Payment = {
    payment_id: number;
    bill_id: number;
    amount_paid: string | number;
    payment_date: string;
    payment_reference: string;
    payment_method: string;
    water_bill?: {
        amount_due: string | number;
        water_meter?: {
            consumer?: { consumer_name: string } | null;
        } | null;
    } | null;
};

type PageLink = {
    url: string | null;
    label: string;
    active: boolean;
};

type Paginated<T> = {
    data: T[];
    links: PageLink[];
};

type PaymentStats = {
    total: number;
    amount_paid: number;
    unique_bills: number;
    recent: number;
};

type BillOption = {
    bill_id: number;
    billing_date: string;
    amount_due: string | number;
    credit_applied: string | number;
    status: string;
    water_meter?: {
        meter_serial: string;
        consumer?: {
            consumer_name: string;
            account_number: string;
        } | null;
    } | null;
};

const breadcrumbs: BreadcrumbItem[] = [{ title: 'Payments', href: '/payments' }];

export default function PaymentIndex({
    payments,
    stats,
    filter,
    bills,
    paymentDateNow,
    paymentMethods,
}: {
    payments: Paginated<Payment>;
    stats: PaymentStats;
    filter: { search: string };
    bills: BillOption[];
    paymentDateNow: string;
    paymentMethods: Record<string, string>;
}) {
    const [formOpen, setFormOpen] = useState(false);
    const [recordError, setRecordError] = useState<string>();
    const availableBills = bills.filter((bill) => bill.status === 'unpaid');
    const form = useForm({
        bill_id: '',
        amount_paid: '',
        payment_date: paymentDateNow,
        payment_method: 'cash',
    });
    const selectedBill = availableBills.find((bill) => String(bill.bill_id) === form.data.bill_id);
    const changeToCredit = selectedBill && form.data.amount_paid !== '' ? Number(form.data.amount_paid) - Number(selectedBill.amount_due) : 0;

    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const options = {
            onSuccess: () => {
                setFormOpen(false);
                setRecordError(undefined);
                form.reset();
            },
            onError: (errors: Record<string, string>) => setRecordError(errors.record),
        };

        form.post('/payments', options);
    };

    const closeForm = () => {
        setFormOpen(false);
        form.reset();
        form.clearErrors();
        setRecordError(undefined);
    };

    const startCreate = () => {
        form.reset();
        form.clearErrors();
        setRecordError(undefined);
        setFormOpen(true);
    };

    const summaryCards = [
        { label: 'Total payments', value: stats?.total ?? 0 },
        { label: 'Total collected', value: Number(stats?.amount_paid ?? 0).toLocaleString() },
        { label: 'Bills paid', value: stats?.unique_bills ?? 0 },
        { label: 'Today', value: stats?.recent ?? 0 },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Payments" />
            <main className="space-y-6 p-4 md:p-6">
                <header className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-semibold">Payments</h1>
                        <p className="text-muted-foreground mt-1 text-sm">Recorded payments and their associated bills</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <button
                            className="bg-primary text-primary-foreground h-9 rounded-md px-3 text-sm font-medium"
                            onClick={startCreate}
                            type="button"
                        >
                            Record payment
                        </button>
                        <form action="/payments" method="get" className="flex gap-2">
                            <input
                                aria-label="Search payments"
                                className="bg-background h-9 w-64 max-w-full rounded-md border px-3 text-sm"
                                defaultValue={filter.search}
                                name="search"
                                placeholder="Search payment reference"
                                type="search"
                            />
                            <button className="h-9 rounded-md border px-3 text-sm font-medium" type="submit">
                                Search
                            </button>
                        </form>
                    </div>
                </header>

                <Dialog
                    open={formOpen}
                    onOpenChange={(open) => {
                        if (open) setFormOpen(true);
                        else closeForm();
                    }}
                >
                    <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
                        <DialogHeader>
                            <DialogTitle>Record payment</DialogTitle>
                            <DialogDescription>Record a payment against an unpaid bill.</DialogDescription>
                        </DialogHeader>
                        <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
                            <div>
                                <label className="mb-1 block text-sm" htmlFor="payment-bill">
                                    Bill
                                </label>
                                <select
                                    id="payment-bill"
                                    className="bg-background h-9 w-full rounded-md border px-3 text-sm"
                                    value={form.data.bill_id}
                                    onChange={(event) => form.setData('bill_id', event.target.value)}
                                    required
                                >
                                    <option value="">Select a bill</option>
                                    {availableBills.map((bill) => (
                                        <option key={bill.bill_id} value={bill.bill_id}>
                                            {bill.water_meter?.consumer?.consumer_name ?? 'Unknown consumer'}
                                            {' - Account '}
                                            {bill.water_meter?.consumer?.account_number ?? 'N/A'}
                                            {' - Meter '}
                                            {bill.water_meter?.meter_serial ?? 'N/A'}
                                            {' - Bill #'}
                                            {bill.bill_id}
                                            {' ('}
                                            {formatAppDate(bill.billing_date)}
                                            {') - '}
                                            {Number(bill.amount_due).toFixed(2)}
                                            {' ('}
                                            {bill.status}
                                            {')'}
                                        </option>
                                    ))}
                                </select>
                                {form.errors.bill_id && <p className="mt-1 text-sm text-red-600">{form.errors.bill_id}</p>}
                            </div>
                            <div>
                                <label className="mb-1 block text-sm" htmlFor="payment-amount">
                                    Amount paid
                                </label>
                                <input
                                    id="payment-amount"
                                    className="bg-background h-9 w-full rounded-md border px-3 text-sm"
                                    min="0.01"
                                    step="0.01"
                                    type="number"
                                    value={form.data.amount_paid}
                                    onChange={(event) => form.setData('amount_paid', event.target.value)}
                                    required
                                />
                                {form.errors.amount_paid && <p className="mt-1 text-sm text-red-600">{form.errors.amount_paid}</p>}
                                {selectedBill && form.data.amount_paid !== '' && changeToCredit < 0 && (
                                    <p className="text-muted-foreground mt-1 text-xs">
                                        Remaining balance after payment: {Math.abs(changeToCredit).toFixed(2)}.
                                    </p>
                                )}
                                {selectedBill && changeToCredit > 0 && (
                                    <p className="text-muted-foreground mt-1 text-xs">
                                        Extra {changeToCredit.toFixed(2)} will be credited to the consumer&apos;s account.
                                    </p>
                                )}
                            </div>
                            <div>
                                <label className="mb-1 block text-sm" htmlFor="payment-method">
                                    Payment method
                                </label>
                                <select
                                    id="payment-method"
                                    className="bg-background h-9 w-full rounded-md border px-3 text-sm"
                                    value={form.data.payment_method}
                                    onChange={(event) => form.setData('payment_method', event.target.value)}
                                    required
                                >
                                    {Object.entries(paymentMethods).map(([value, label]) => (
                                        <option key={value} value={value}>
                                            {label}
                                        </option>
                                    ))}
                                </select>
                                {form.errors.payment_method && <p className="mt-1 text-sm text-red-600">{form.errors.payment_method}</p>}
                            </div>
                            <div>
                                <label className="mb-1 block text-sm" htmlFor="payment-date">
                                    Payment date (Philippine time)
                                </label>
                                <input
                                    id="payment-date"
                                    className="bg-background h-9 w-full rounded-md border px-3 text-sm"
                                    type="datetime-local"
                                    value={form.data.payment_date}
                                    onChange={(event) => form.setData('payment_date', event.target.value)}
                                    required
                                />
                                <p className="text-muted-foreground mt-1 text-xs">Time zone: Asia/Manila (UTC+08:00)</p>
                                {form.errors.payment_date && <p className="mt-1 text-sm text-red-600">{form.errors.payment_date}</p>}
                            </div>
                            <div className="flex items-end gap-2">
                                <button
                                    className="bg-primary text-primary-foreground h-9 rounded-md px-3 text-sm font-medium"
                                    disabled={form.processing || availableBills.length === 0}
                                    type="submit"
                                >
                                    Record payment
                                </button>
                            </div>
                            {recordError && <p className="text-sm text-red-600 sm:col-span-2">{recordError}</p>}
                        </form>
                    </DialogContent>
                </Dialog>

                <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                    {summaryCards.map((card) => (
                        <div key={card.label} className="bg-card rounded-lg border p-4 shadow-sm">
                            <p className="text-muted-foreground text-sm">{card.label}</p>
                            <h2 className="mt-3 text-3xl font-bold tracking-tight">{card.value}</h2>
                        </div>
                    ))}
                </section>

                <div className="overflow-x-auto rounded-md border">
                    <table className="w-full min-w-[760px] text-left text-sm">
                        <thead className="bg-muted/50 text-muted-foreground border-b">
                            <tr>
                                <th className="px-4 py-3 font-medium">Reference</th>
                                <th className="px-4 py-3 font-medium">Bill</th>
                                <th className="px-4 py-3 font-medium">Payment date</th>
                                <th className="px-4 py-3 font-medium">Method</th>
                                <th className="px-4 py-3 text-right font-medium">Amount paid</th>
                                <th className="px-4 py-3 text-right font-medium">Amount due</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {payments.data.map((payment) => (
                                <tr key={payment.payment_id}>
                                    <td className="px-4 py-3 font-medium">{payment.payment_reference}</td>
                                    <td className="px-4 py-3">
                                        #{payment.bill_id}
                                        <span className="text-muted-foreground ml-1">
                                            {payment.water_bill?.water_meter?.consumer?.consumer_name ?? 'Unknown consumer'}
                                        </span>
                                    </td>
                                    <td className="px-4 py-3">{payment.payment_date}</td>
                                    <td className="px-4 py-3">{paymentMethods[payment.payment_method] ?? payment.payment_method}</td>
                                    <td className="px-4 py-3 text-right">{Number(payment.amount_paid).toFixed(2)}</td>
                                    <td className="px-4 py-3 text-right">
                                        {payment.water_bill ? Number(payment.water_bill.amount_due).toFixed(2) : '—'}
                                    </td>
                                </tr>
                            ))}
                            {payments.data.length === 0 && (
                                <tr>
                                    <td className="text-muted-foreground px-4 py-8 text-center" colSpan={6}>
                                        No payments found.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>

                <nav aria-label="Payment pages" className="flex flex-wrap gap-1">
                    {payments.links.map((link, index) =>
                        link.url ? (
                            <Link
                                key={`${link.label}-${index}`}
                                href={link.url}
                                className={`rounded border px-3 py-1.5 text-sm ${link.active ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'}`}
                                dangerouslySetInnerHTML={{ __html: link.label }}
                            />
                        ) : (
                            <span
                                key={`${link.label}-${index}`}
                                className="text-muted-foreground rounded border px-3 py-1.5 text-sm"
                                dangerouslySetInnerHTML={{ __html: link.label }}
                            />
                        ),
                    )}
                </nav>
            </main>
        </AppLayout>
    );
}
