import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  MapPin,
  PackageCheck,
  RefreshCw,
  Search,
  ShieldCheck,
  Truck,
  Wallet,
} from 'lucide-react';
import { centralApi, CentralApiError } from '../api/centralClient';
import {
  Badge,
  Banner,
  Button,
  Card,
  DataTable,
  EmptyState,
  ExpandableCard,
  Modal,
  Select,
  Skeleton,
  StatCard,
  TableHead,
  TableShell,
  Tabs,
  Td,
  Th,
  Tr,
} from '../components/ui';

function fmtInr(minor: number): string {
  return `₹${(minor / 100).toLocaleString('en-IN', {
    minimumFractionDigits: minor % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

function shipmentTone(status: string): 'emerald' | 'amber' | 'red' | 'blue' | 'neutral' {
  if (status === 'DELIVERED') return 'emerald';
  if (['NDR_PENDING', 'UNDELIVERED', 'RTO_INITIATED', 'RTO_IN_TRANSIT'].includes(status)) return 'amber';
  if (['CANCELLED', 'LOST', 'DAMAGED', 'EXCEPTION'].includes(status)) return 'red';
  if (['PICKED_UP', 'IN_TRANSIT', 'REACHED_DESTINATION', 'OUT_FOR_DELIVERY'].includes(status)) return 'blue';
  return 'neutral';
}

export const LogisticsControlPage: React.FC = () => {
  const [tab, setTab] = useState<'shipments' | 'shiprocket' | 'cod' | 'ndr_rto' | 'policies'>(
    'shipments'
  );
  const [overview, setOverview] = useState<any>(null);
  const [shipments, setShipments] = useState<any[]>([]);
  const [codRows, setCodRows] = useState<any[]>([]);
  const [ndrRows, setNdrRows] = useState<any[]>([]);
  const [rtoRows, setRtoRows] = useState<any[]>([]);
  const [policies, setPolicies] = useState<any[]>([]);
  const [pickupLocations, setPickupLocations] = useState<any[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Shiprocket Diagnostics & Rate Tester
  const [healthResult, setHealthResult] = useState<any>(null);
  const [pickupPin, setPickupPin] = useState('700001');
  const [deliveryPin, setDeliveryPin] = useState('110001');
  const [weightGrams, setWeightGrams] = useState('1000');
  const [isCodTest, setIsCodTest] = useState<'PREPAID' | 'COD'>('PREPAID');
  const [strategyTest, setStrategyTest] = useState<'BALANCED' | 'LOWEST_COST' | 'FASTEST'>('BALANCED');
  const [rateResult, setRateResult] = useState<any>(null);

  // Shipment timeline modal
  const [detailModal, setDetailModal] = useState<any>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ov, shp, cod, ndr, rto, pol] = await Promise.all([
        centralApi.getLogisticsOverview(),
        centralApi.listLogisticsShipments({
          search: search.trim() || undefined,
          status: statusFilter,
        }),
        centralApi.listCodTransactions(),
        centralApi.listLogisticsNdr(),
        centralApi.listLogisticsRto(),
        centralApi.listShippingPolicies(),
      ]);
      setOverview(ov);
      setShipments(shp.shipments);
      setCodRows(cod.transactions);
      setNdrRows(ndr.ndr);
      setRtoRows(rto.rto);
      setPolicies(pol.policies);
    } catch (err) {
      setError(
        err instanceof CentralApiError ? err.message : 'Failed to load Logistics Gateway data.'
      );
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function handleHealthCheck() {
    setError(null);
    setBanner(null);
    try {
      const [health, pickups] = await Promise.all([
        centralApi.testLogisticsProviderHealth('SHIPROCKET'),
        centralApi.listProviderPickupLocations('SHIPROCKET'),
      ]);
      setHealthResult(health);
      setPickupLocations(pickups.locations);
      setBanner(
        `Shiprocket health check complete (${health.mode} mode · live booking ${
          health.liveBookingEnabled ? 'ENABLED' : 'SAFE-GATED'
        }).`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Shiprocket health check failed.');
    }
  }

  async function handleRateTest(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const res = await centralApi.checkLogisticsServiceability({
        providerKey: 'SHIPROCKET',
        pickupPincode: pickupPin.trim(),
        deliveryPincode: deliveryPin.trim(),
        weightGrams: Math.max(100, Number(weightGrams || 500)),
        isCod: isCodTest === 'COD',
        orderSubtotalMinor: 199900,
        strategy: strategyTest,
      });
      setRateResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Rate check failed.');
    }
  }

  return (
    <div className="space-y-5">
      <Card padding="xs" className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-xs text-central-muted">
          <Badge tone="obsidian" dot>
            GymDeck Logistics Gateway
          </Badge>
          <span>
            Centralized Shiprocket orchestration, multi-vendor shipment timelines, COD & NDR/RTO.
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="obsidian"
            size="sm"
            onClick={() => void handleHealthCheck()}
            leftIcon={<ShieldCheck className="w-3.5 h-3.5" />}
          >
            Test Shiprocket Connection
          </Button>
          <Button
            variant="secondary"
            size="sm"
            loading={loading}
            onClick={() => void loadAll()}
            leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
          >
            Refresh
          </Button>
        </div>
      </Card>

      {error && (
        <Banner tone="error" title="Logistics Error" onDismiss={() => setError(null)}>
          {error}
        </Banner>
      )}
      {banner && (
        <Banner tone="success" title="Status" onDismiss={() => setBanner(null)}>
          {banner}
        </Banner>
      )}

      {/* KPI Strip */}
      {loading && !overview ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      ) : overview ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
          <StatCard compact label="Total Shipments" value={overview.metrics.totalShipments} tone="obsidian" />
          <StatCard compact label="Awaiting Pickup" value={overview.metrics.awaitingPickup} tone="default" />
          <StatCard compact label="In Transit" value={overview.metrics.inTransit} tone="blue" />
          <StatCard compact label="Out for Delivery" value={overview.metrics.outForDelivery} tone="accent" />
          <StatCard compact label="Delivered" value={overview.metrics.delivered} tone="emerald" />
          <StatCard compact label="NDR Pending" value={overview.metrics.ndrPending} tone="amber" />
          <StatCard compact label="RTO Active" value={overview.metrics.rtoInitiated} tone="red" />
          <StatCard
            compact
            label="COD Pending"
            value={overview.metrics.codPendingReconciliation}
            tone="amber"
          />
        </div>
      ) : null}

      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { id: 'shipments', label: 'Shipments', count: shipments.length, icon: <Truck className="w-3.5 h-3.5" /> },
          { id: 'shiprocket', label: 'Shiprocket & Rates', icon: <MapPin className="w-3.5 h-3.5" /> },
          { id: 'cod', label: 'COD Reconciliation', count: codRows.length, icon: <Wallet className="w-3.5 h-3.5" /> },
          { id: 'ndr_rto', label: 'NDR & RTO', count: ndrRows.length + rtoRows.length, icon: <AlertTriangle className="w-3.5 h-3.5" /> },
          { id: 'policies', label: 'Shipping Policies', count: policies.length, icon: <PackageCheck className="w-3.5 h-3.5" /> },
        ]}
      />

      {/* Tab 1: Shipments */}
      {tab === 'shipments' && (
        <div className="space-y-4">
          <Card padding="xs" className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search className="w-3.5 h-3.5 text-central-muted absolute left-3 top-2.5 pointer-events-none" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search shipment #, AWB, order #, seller…"
                className="central-input h-8 pl-8 text-xs"
              />
            </div>
            <Select
              ariaLabel="Filter shipment status"
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { value: 'ALL', label: 'All Shipment Statuses' },
                { value: 'AWB_ASSIGNED', label: 'AWB_ASSIGNED' },
                { value: 'LABEL_GENERATED', label: 'LABEL_GENERATED' },
                { value: 'PICKUP_SCHEDULED', label: 'PICKUP_SCHEDULED' },
                { value: 'IN_TRANSIT', label: 'IN_TRANSIT' },
                { value: 'OUT_FOR_DELIVERY', label: 'OUT_FOR_DELIVERY' },
                { value: 'DELIVERED', label: 'DELIVERED' },
                { value: 'NDR_PENDING', label: 'NDR_PENDING' },
                { value: 'RTO_INITIATED', label: 'RTO_INITIATED' },
              ]}
              align="right"
            />
          </Card>

          <TableShell>
            {shipments.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={<Truck className="w-5 h-5" />}
                  title="No shipments recorded yet"
                  description="Shipments booked via Seller/Owner Fulfilment appear here with live timelines."
                />
              </div>
            ) : (
              <DataTable>
                <TableHead>
                  <tr>
                    <Th>Shipment / Order</Th>
                    <Th>Seller</Th>
                    <Th>Courier & AWB</Th>
                    <Th>Status</Th>
                    <Th className="text-right">Shipping Breakdown</Th>
                    <Th className="text-right">Action</Th>
                  </tr>
                </TableHead>
                <tbody>
                  {shipments.map((s) => (
                    <Tr
                      key={s.id}
                      clickable
                      onClick={async () => {
                        const detail = await centralApi.getLogisticsShipmentDetail(s.id);
                        setDetailModal(detail);
                      }}
                    >
                      <Td>
                        <div className="font-mono font-bold text-central-ink">{s.shipmentNumber}</div>
                        <div className="text-[11px] text-central-muted font-mono">
                          Order: {s.orderNumber} {s.isMockShipment ? '· MOCK' : ''}
                        </div>
                      </Td>
                      <Td className="font-semibold">{s.sellerName}</Td>
                      <Td>
                        <div className="font-semibold">{s.courierName || s.providerKey}</div>
                        <div className="font-mono text-[11px] text-central-muted">
                          {s.awbNumber || 'Pending AWB'}
                        </div>
                      </Td>
                      <Td>
                        <Badge tone={shipmentTone(s.normalizedStatus)} dot>
                          {s.normalizedStatus}
                        </Badge>
                      </Td>
                      <Td className="text-right font-mono text-[11px] tabular-nums">
                        <div>Cost: {fmtInr(s.actualCourierCostMinor)}</div>
                        <div className="text-central-muted">
                          Cust: {fmtInr(s.customerShippingChargeMinor)} · Sub:{' '}
                          {fmtInr(s.platformSubsidyMinor)}
                        </div>
                      </Td>
                      <Td className="text-right" onClick={(e) => e.stopPropagation()}>
                        <Button
                          variant="secondary"
                          size="xs"
                          onClick={async () => {
                            await centralApi.scheduleLogisticsPickup(s.id);
                            setBanner(`Pickup scheduled for ${s.shipmentNumber}.`);
                            await loadAll();
                          }}
                        >
                          Schedule Pickup
                        </Button>
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </DataTable>
            )}
          </TableShell>
        </div>
      )}

      {/* Tab 2: Shiprocket Connectivity, Pickup Locations & Serviceability */}
      {tab === 'shiprocket' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <ExpandableCard
            defaultExpanded
            icon={<MapPin className="w-4 h-4 text-central-accent" />}
            title="Shiprocket Provider & Pickup Locations"
            subtitle="Backend-only token auth, mode status, and verified pickup locations"
            badge={
              healthResult ? (
                <Badge tone={healthResult.authenticated ? 'emerald' : 'amber'} dot>
                  {healthResult.authenticated ? `AUTH OK (${healthResult.mode})` : healthResult.mode}
                </Badge>
              ) : undefined
            }
          >
            <div className="space-y-3 text-xs">
              <Button variant="obsidian" size="sm" onClick={() => void handleHealthCheck()}>
                Run Live Auth & Pickup Fetch
              </Button>
              {pickupLocations.length === 0 ? (
                <EmptyState
                  title="No pickup locations fetched yet"
                  description="Click 'Run Live Auth & Pickup Fetch' to verify Shiprocket credentials and list pickup warehouses."
                />
              ) : (
                <div className="space-y-2">
                  {pickupLocations.map((loc) => (
                    <div
                      key={loc.locationCode}
                      className="rounded-xl border border-central-border bg-central-surface-subtle p-3 flex items-center justify-between"
                    >
                      <div>
                        <div className="font-bold text-central-ink">
                          {loc.locationCode} — {loc.name}
                        </div>
                        <div className="text-central-muted">
                          {loc.address}, {loc.city}, {loc.state} {loc.pincode}
                        </div>
                      </div>
                      <Badge tone={loc.verified ? 'emerald' : 'amber'}>
                        {loc.verified ? 'Verified' : 'Pending'}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </ExpandableCard>

          <ExpandableCard
            defaultExpanded
            icon={<Truck className="w-4 h-4 text-emerald-400" />}
            title="Serviceability & Shipping Rate Comparison"
            subtitle="Compare courier rates, volumetric weight, ETAs, and policy breakdown"
          >
            <form onSubmit={handleRateTest} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                <div>
                  <label className="block font-bold mb-1">Pickup PIN</label>
                  <input
                    required
                    value={pickupPin}
                    onChange={(e) => setPickupPin(e.target.value)}
                    className="central-input h-8 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Delivery PIN</label>
                  <input
                    required
                    value={deliveryPin}
                    onChange={(e) => setDeliveryPin(e.target.value)}
                    className="central-input h-8 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Weight (g)</label>
                  <input
                    required
                    type="number"
                    min="100"
                    value={weightGrams}
                    onChange={(e) => setWeightGrams(e.target.value)}
                    className="central-input h-8 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Payment Mode</label>
                  <Select
                    className="w-full"
                    value={isCodTest}
                    onChange={(v) => setIsCodTest(v as 'PREPAID' | 'COD')}
                    options={[
                      { value: 'PREPAID', label: 'Prepaid' },
                      { value: 'COD', label: 'Cash on Delivery (COD)' },
                    ]}
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Strategy</label>
                  <Select
                    className="w-full"
                    value={strategyTest}
                    onChange={(v) => setStrategyTest(v as any)}
                    options={[
                      { value: 'BALANCED', label: 'Balanced (Default)' },
                      { value: 'LOWEST_COST', label: 'Lowest Cost' },
                      { value: 'FASTEST', label: 'Fastest ETA' },
                    ]}
                  />
                </div>
                <div className="flex items-end">
                  <Button type="submit" variant="primary" size="sm" className="w-full">
                    Check Rates
                  </Button>
                </div>
              </div>

              {rateResult && (
                <div className="space-y-2 pt-2 border-t border-central-border">
                  <div className="flex items-center justify-between">
                    <span className="font-bold">
                      {rateResult.courierCount} couriers · Chargeable{' '}
                      {rateResult.chargeableWeightGrams}g
                    </span>
                    <Badge tone={rateResult.isMock ? 'amber' : 'emerald'}>
                      {rateResult.isMock ? 'MOCK QUOTE' : 'LIVE SHIPROCKET QUOTE'}
                    </Badge>
                  </div>
                  {rateResult.couriers.slice(0, 5).map((c: any) => (
                    <div
                      key={c.courierId}
                      className="flex items-center justify-between rounded-lg border border-central-border px-3 py-2"
                    >
                      <div>
                        <span className="font-bold">{c.courierName}</span>
                        <span className="ml-2 text-central-muted">
                          {c.estimatedDays ? `${c.estimatedDays}d ETA` : c.etd || ''}
                        </span>
                      </div>
                      <span className="font-mono font-bold tabular-nums">
                        {fmtInr(c.rateMinor)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </form>
          </ExpandableCard>
        </div>
      )}

      {/* Tab 3: COD Reconciliation */}
      {tab === 'cod' && (
        <TableShell>
          {codRows.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<Wallet className="w-5 h-5" />}
                title="No COD transactions yet"
                description="Cash-on-Delivery shipments generate trackable COD remittance & reconciliation records."
              />
            </div>
          ) : (
            <DataTable>
              <TableHead>
                <tr>
                  <Th>Order</Th>
                  <Th>Seller</Th>
                  <Th>COD Status</Th>
                  <Th className="text-right">Expected</Th>
                  <Th className="text-right">Remitted</Th>
                  <Th className="text-right">Variance</Th>
                </tr>
              </TableHead>
              <tbody>
                {codRows.map((c) => (
                  <Tr key={c.id}>
                    <Td className="font-mono font-bold">{c.orderNumber}</Td>
                    <Td>{c.sellerName}</Td>
                    <Td>
                      <Badge tone={c.codStatus === 'COD_RECONCILED' ? 'emerald' : 'amber'} dot>
                        {c.codStatus}
                      </Badge>
                    </Td>
                    <Td className="text-right font-mono tabular-nums">
                      {fmtInr(c.expectedCodMinor)}
                    </Td>
                    <Td className="text-right font-mono tabular-nums">
                      {fmtInr(c.remittedMinor)}
                    </Td>
                    <Td className="text-right font-mono font-bold tabular-nums">
                      {fmtInr(c.varianceMinor)}
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </DataTable>
          )}
        </TableShell>
      )}

      {/* Tab 4: NDR & RTO */}
      {tab === 'ndr_rto' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <ExpandableCard defaultExpanded title={`NDR Cases (${ndrRows.length})`}>
            {ndrRows.length === 0 ? (
              <EmptyState title="No NDR cases" description="Failed delivery attempts appear here." />
            ) : (
              <div className="space-y-2 text-xs">
                {ndrRows.map((n) => (
                  <div key={n.id} className="rounded-xl border border-central-border p-3">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold">{n.orderNumber}</span>
                      <Badge tone="amber">{n.status}</Badge>
                    </div>
                    <div className="mt-1 text-central-muted">{n.ndrReason}</div>
                  </div>
                ))}
              </div>
            )}
          </ExpandableCard>

          <ExpandableCard defaultExpanded title={`RTO Records (${rtoRows.length})`}>
            {rtoRows.length === 0 ? (
              <EmptyState title="No RTO records" description="Return-to-origin shipments appear here." />
            ) : (
              <div className="space-y-2 text-xs">
                {rtoRows.map((r) => (
                  <div key={r.id} className="rounded-xl border border-central-border p-3">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold">{r.orderNumber}</span>
                      <Badge tone="red">{r.rtoStatus}</Badge>
                    </div>
                    <div className="mt-1 text-central-muted">
                      {r.rtoReason} · Restocked: {r.inventoryRestocked ? 'Yes' : 'No'}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </ExpandableCard>
        </div>
      )}

      {/* Tab 5: Shipping Policies */}
      {tab === 'policies' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {policies.map((p) => (
            <Card key={p.id}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-bold text-sm text-central-ink">{p.name}</div>
                  <div className="font-mono text-[11px] text-central-muted">{p.policyKey}</div>
                </div>
                <Badge tone="obsidian">{p.model}</Badge>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                <div className="rounded-lg bg-central-surface-subtle p-2">
                  <div className="text-[10px] font-bold uppercase text-central-muted">Flat Rate</div>
                  <div className="font-mono font-bold">{fmtInr(p.flatRateMinor)}</div>
                </div>
                <div className="rounded-lg bg-central-surface-subtle p-2">
                  <div className="text-[10px] font-bold uppercase text-central-muted">Free Above</div>
                  <div className="font-mono font-bold">{fmtInr(p.freeShippingThresholdMinor)}</div>
                </div>
                <div className="rounded-lg bg-central-surface-subtle p-2">
                  <div className="text-[10px] font-bold uppercase text-central-muted">Strategy</div>
                  <div className="font-mono font-bold">{p.selectionStrategy}</div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Shipment Detail Modal */}
      <Modal
        open={Boolean(detailModal)}
        onClose={() => setDetailModal(null)}
        title={detailModal ? `Shipment ${detailModal.shipment.shipmentNumber}` : 'Shipment Detail'}
        subtitle={
          detailModal
            ? `AWB: ${detailModal.shipment.awbNumber || 'Pending'} · Status: ${detailModal.shipment.normalizedStatus}`
            : ''
        }
        maxWidthClass="max-w-2xl"
      >
        {detailModal && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-central-border bg-central-surface-subtle p-3.5">
              <div>
                <div className="text-[10px] font-bold uppercase text-central-muted">Courier</div>
                <div className="font-bold">{detailModal.shipment.courierName || 'Unassigned'}</div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-central-muted">Payment Mode</div>
                <div className="font-bold">{detailModal.shipment.paymentMode}</div>
              </div>
            </div>

            <div>
              <h4 className="font-bold uppercase tracking-wider text-central-muted mb-2">
                Chronological Tracking Timeline ({detailModal.events.length})
              </h4>
              <div className="space-y-2">
                {detailModal.events.map((ev: any) => (
                  <div
                    key={ev.id}
                    className="flex items-start gap-2.5 rounded-xl border border-central-border p-3"
                  >
                    <CheckCircle2 className="w-4 h-4 text-central-accent shrink-0 mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold">{ev.normalizedStatus}</span>
                        <span className="font-mono text-[10px] text-central-muted">
                          {new Date(ev.occurredAt).toLocaleString()}
                        </span>
                      </div>
                      <div className="text-central-muted mt-0.5">
                        {ev.activity} {ev.location ? `· ${ev.location}` : ''} ({ev.source})
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
