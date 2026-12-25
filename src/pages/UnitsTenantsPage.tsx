import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Calendar,
  Edit3,
  Home,
  Phone,
  Plus,
  Search,
  Trash2,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import { ConfirmModal } from '../components/ConfirmModal';
import { useApp } from '../context/AppContext';
import type { BuildingRecord, DepositStatus, TenantRecord, UnitRecord, UnitType } from '../types';
import { formatDateArabic, formatMoney, getTodayISO, unitTypeLabel } from '../utils/format';

interface UnitsTenantsPageProps {
  pendingAssignUnitId: string | null;
  clearPendingAssignUnit: () => void;
}

export const UnitsTenantsPage: React.FC<UnitsTenantsPageProps> = ({
  pendingAssignUnitId,
  clearPendingAssignUnit,
}) => {
  const {
    dataset,
    saveBuilding,
    deleteBuilding,
    saveUnit,
    deleteUnit,
    saveTenant,
    deleteTenant,
    setActiveTenantDrawerId,
  } = useApp();

  const [subTab, setSubTab] = useState<'properties' | 'tenants'>('properties');
  const [tenantStatusTab, setTenantStatusTab] = useState<'active' | 'ended'>('active');
  const [search, setSearch] = useState('');

  // Building Form Modal
  const [buildingModal, setBuildingModal] = useState<{ open: boolean; editing?: BuildingRecord }>({ open: false });
  const [bName, setBName] = useState('');
  const [bOwnerName, setBOwnerName] = useState('');
  const [bAddress, setBAddress] = useState('');
  const [bFloors, setBFloors] = useState('1');
  const [bNotes, setBNotes] = useState('');

  // Unit Form Modal
  const [unitModal, setUnitModal] = useState<{ open: boolean; editing?: UnitRecord; defaultBuildingId?: string }>({
    open: false,
  });
  const [uBuildingId, setUBuildingId] = useState('');
  const [uNumber, setUNumber] = useState('');
  const [uType, setUType] = useState<UnitType>('apartment');
  const [uFloor, setUFloor] = useState('');
  const [uRent, setURent] = useState('');
  const [uElec, setUElec] = useState('');
  const [uWater, setUWater] = useState('');
  const [uNotes, setUNotes] = useState('');

  // Tenant Form Modal
  const [tenantModal, setTenantModal] = useState<{ open: boolean; editing?: TenantRecord; defaultUnitId?: string }>({
    open: false,
  });
  const [tUnitId, setTUnitId] = useState('');
  const [tName, setTName] = useState('');
  const [tPhone, setTPhone] = useState('');
  const [tAltPhone, setTAltPhone] = useState('');
  const [tIdNumber, setTIdNumber] = useState('');
  const [tOccupation, setTOccupation] = useState('');
  const [tFamilySize, setTFamilySize] = useState('1');
  const [tCheckIn, setTCheckIn] = useState(getTodayISO());
  const [tCheckOut, setTCheckOut] = useState('');
  const [tRent, setTRent] = useState('');
  const [tDueDay, setTDueDay] = useState(String(dataset.settings.default_due_day || 1));
  const [tDeposit, setTDeposit] = useState('0');
  const [tDepositStatus, setTDepositStatus] = useState<DepositStatus>('held');
  const [tNotes, setTNotes] = useState('');

  const [confirmDelete, setConfirmDelete] = useState<{
    type: 'building' | 'unit' | 'tenant';
    id: string;
    label: string;
  } | null>(null);

  const cur = dataset.settings.currency;
  const buildings = useMemo(() => dataset.buildings.filter((b) => !b.deleted_at), [dataset.buildings]);
  const units = useMemo(() => dataset.units.filter((u) => !u.deleted_at), [dataset.units]);
  const tenants = useMemo(() => dataset.tenants.filter((t) => !t.deleted_at), [dataset.tenants]);

  const activeTenantByUnit = useMemo(() => {
    const map = new Map<string, TenantRecord>();
    for (const t of tenants) {
      if (t.status === 'active') map.set(t.unit_id, t);
    }
    return map;
  }, [tenants]);

  const openBuildingForm = (b?: BuildingRecord) => {
    setBName(b?.name || '');
    setBOwnerName(b?.owner_name || '');
    setBAddress(b?.address || '');
    setBFloors(String(b?.floors_count || 1));
    setBNotes(b?.notes || '');
    setBuildingModal({ open: true, editing: b });
  };

  const openUnitForm = (u?: UnitRecord, defaultBuildingId?: string) => {
    setUBuildingId(u?.building_id || defaultBuildingId || buildings[0]?.id || '');
    setUNumber(u?.unit_number || '');
    setUType(u?.unit_type || 'apartment');
    setUFloor(u?.floor || '');
    setURent(u ? String(u.monthly_rent) : '');
    setUElec(u?.electricity_meter || '');
    setUWater(u?.water_meter || '');
    setUNotes(u?.notes || '');
    setUnitModal({ open: true, editing: u, defaultBuildingId });
  };

  const openTenantForm = (t?: TenantRecord, defaultUnitId?: string) => {
    const chosenUnitId = t?.unit_id || defaultUnitId || units.find((u) => !activeTenantByUnit.has(u.id))?.id || units[0]?.id || '';
    const chosenUnit = units.find((u) => u.id === chosenUnitId);
    setTUnitId(chosenUnitId);
    setTName(t?.full_name || '');
    setTPhone(t?.phone || '');
    setTAltPhone(t?.alt_phone || '');
    setTIdNumber(t?.id_number || '');
    setTOccupation(t?.occupation || '');
    setTFamilySize(String(t?.family_size || 1));
    setTCheckIn(t?.check_in_date || getTodayISO());
    setTCheckOut(t?.check_out_date || '');
    setTRent(t ? String(t.monthly_rent) : chosenUnit ? String(chosenUnit.monthly_rent) : '');
    setTDueDay(String(t?.due_day || dataset.settings.default_due_day || 1));
    setTDeposit(t ? String(t.deposit_amount) : chosenUnit ? String(chosenUnit.monthly_rent) : '0');
    setTDepositStatus(t?.deposit_status || 'held');
    setTNotes(t?.notes || '');
    setTenantModal({ open: true, editing: t, defaultUnitId });
  };

  useEffect(() => {
    if (pendingAssignUnitId) {
      openTenantForm(undefined, pendingAssignUnitId);
      clearPendingAssignUnit();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingAssignUnitId]);

  const handleSaveBuilding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bName.trim()) return;
    await saveBuilding({
      id: buildingModal.editing?.id,
      name: bName,
      owner_name: bOwnerName,
      address: bAddress,
      floors_count: Number.parseInt(bFloors, 10) || 1,
      notes: bNotes,
    });
    setBuildingModal({ open: false });
  };

  const handleSaveUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uNumber.trim()) return;
    let targetBuildingId = uBuildingId;
    if (!targetBuildingId) {
      const created = await saveBuilding({ name: 'العقار الرئيسي', address: '', floors_count: 1, notes: '' });
      targetBuildingId = created.id;
    }
    await saveUnit({
      id: unitModal.editing?.id,
      building_id: targetBuildingId,
      unit_number: uNumber,
      unit_type: uType,
      floor: uFloor,
      monthly_rent: Number.parseFloat(uRent) || 0,
      electricity_meter: uElec,
      water_meter: uWater,
      notes: uNotes,
    });
    setUnitModal({ open: false });
  };

  const handleSaveTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tName.trim() || !tUnitId) return;
    await saveTenant({
      id: tenantModal.editing?.id,
      unit_id: tUnitId,
      full_name: tName,
      phone: tPhone,
      alt_phone: tAltPhone,
      id_number: tIdNumber,
      occupation: tOccupation,
      family_size: Number.parseInt(tFamilySize, 10) || 1,
      check_in_date: tCheckIn,
      check_out_date: tCheckOut || null,
      monthly_rent: Number.parseFloat(tRent) || 0,
      due_day: Math.min(28, Math.max(1, Number.parseInt(tDueDay, 10) || 1)),
      deposit_amount: Number.parseFloat(tDeposit) || 0,
      deposit_status: tDepositStatus,
      status: tenantModal.editing?.status || 'active',
      notes: tNotes,
    });
    setTenantModal({ open: false });
  };

  const filteredTenants = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tenants
      .filter((t) => t.status === tenantStatusTab)
      .filter((t) => {
        if (!q) return true;
        const unit = units.find((u) => u.id === t.unit_id);
        return [t.full_name, t.phone, t.id_number, unit?.unit_number || ''].join(' ').toLowerCase().includes(q);
      })
      .sort((a, b) => b.check_in_date.localeCompare(a.check_in_date));
  }, [tenants, tenantStatusTab, search, units]);

  return (
    <div className="space-y-3.5">
      {/* Sub-Tabs */}
      <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-white dark:bg-surface-900 border border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setSubTab('properties')}
          className={`py-2.5 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all ${
            subTab === 'properties'
              ? 'bg-emerald-600 text-white shadow'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <Building2 className="w-4 h-4" />
          <span>العمارات والوحدات ({units.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('tenants')}
          className={`py-2.5 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all ${
            subTab === 'tenants'
              ? 'bg-emerald-600 text-white shadow'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <User className="w-4 h-4" />
          <span>دليل المستأجرين ({tenants.filter((t) => t.status === 'active').length})</span>
        </button>
      </div>

      {subTab === 'properties' ? (
        <>
          {/* Quick Action Buttons */}
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => openBuildingForm()}
              className="py-2.5 px-2 rounded-2xl bg-slate-900 dark:bg-surface-800 text-white border border-slate-700 font-black text-xs flex items-center justify-center gap-1 active:scale-95"
            >
              <Plus className="w-4 h-4 text-emerald-400" />
              <span>عمارة جديدة</span>
            </button>
            <button
              type="button"
              onClick={() => openUnitForm()}
              className="py-2.5 px-2 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs flex items-center justify-center gap-1 active:scale-95"
            >
              <Plus className="w-4 h-4" />
              <span>شقة / محل</span>
            </button>
            <button
              type="button"
              disabled={units.length === 0}
              onClick={() => openTenantForm()}
              className="py-2.5 px-2 rounded-2xl bg-teal-600 hover:bg-teal-700 disabled:opacity-40 text-white font-black text-xs flex items-center justify-center gap-1 active:scale-95"
            >
              <UserPlus className="w-4 h-4" />
              <span>مستأجر جديد</span>
            </button>
          </div>

          {buildings.length === 0 ? (
            <div className="rounded-3xl bg-white dark:bg-surface-900 border border-slate-200 dark:border-slate-800 p-8 text-center space-y-3">
              <Building2 className="w-10 h-10 mx-auto text-emerald-500" />
              <p className="text-sm font-black">لا توجد عمارات أو وحدات مسجلة بعد</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                أضف عمارتك الأولى (أو مجموعة محلات) ثم أضف الشقق والمحلات بداخلها
              </p>
              <button
                type="button"
                onClick={() => openBuildingForm()}
                className="px-5 py-2.5 rounded-2xl bg-emerald-600 text-white text-xs font-black"
              >
                + إضافة عمارة الآن
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {buildings.map((b) => {
                const bUnits = units
                  .filter((u) => u.building_id === b.id)
                  .sort((a, b2) => a.unit_number.localeCompare(b2.unit_number, 'ar', { numeric: true }));
                return (
                  <div
                    key={b.id}
                    className="rounded-3xl bg-white dark:bg-surface-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm"
                  >
                    <div className="px-4 py-3 bg-slate-50 dark:bg-surface-800/70 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="text-sm font-black text-slate-900 dark:text-white truncate">{b.name}</h3>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {b.owner_name ? `المالك: ${b.owner_name} • ` : ''}
                          {b.address || 'بدون عنوان'} • {bUnits.length} وحدة
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openUnitForm(undefined, b.id)}
                          className="px-2.5 py-1.5 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-[11px] font-black"
                        >
                          + وحدة
                        </button>
                        <button
                          type="button"
                          onClick={() => openBuildingForm(b)}
                          className="p-2 rounded-xl text-slate-500 hover:bg-slate-200 dark:hover:bg-surface-700"
                          aria-label="تعديل العمارة"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete({ type: 'building', id: b.id, label: b.name })}
                          className="p-2 rounded-xl text-rose-500 hover:bg-rose-500/10"
                          aria-label="حذف العمارة"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="p-3 space-y-2">
                      {bUnits.length === 0 ? (
                        <p className="text-xs text-slate-400 text-center py-3">لا توجد وحدات في هذه العمارة بعد</p>
                      ) : (
                        bUnits.map((u) => {
                          const activeT = activeTenantByUnit.get(u.id);
                          return (
                            <div
                              key={u.id}
                              className="rounded-2xl bg-slate-50 dark:bg-surface-800/60 border border-slate-200/70 dark:border-slate-700/60 p-3 flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <Home className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                                  <span className="text-sm font-black">{u.unit_number}</span>
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-slate-200/70 dark:bg-surface-700 text-slate-600 dark:text-slate-300">
                                    {unitTypeLabel(u.unit_type)}
                                  </span>
                                  {u.floor && (
                                    <span className="text-[10px] text-slate-500">الطابق: {u.floor}</span>
                                  )}
                                </div>
                                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                                  الإيجار: <strong className="text-slate-900 dark:text-white">{formatMoney(u.monthly_rent, cur)}</strong>
                                  {activeT ? (
                                    <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                                      {' '}• مؤجرة لـ {activeT.full_name}
                                    </span>
                                  ) : (
                                    <span className="text-amber-600 dark:text-amber-400 font-bold"> • شاغرة</span>
                                  )}
                                </p>
                              </div>

                              <div className="flex items-center gap-1 shrink-0">
                                {activeT ? (
                                  <button
                                    type="button"
                                    onClick={() => setActiveTenantDrawerId(activeT.id)}
                                    className="px-2.5 py-1.5 rounded-xl bg-slate-200 dark:bg-surface-700 text-[11px] font-bold"
                                  >
                                    المستأجر
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => openTenantForm(undefined, u.id)}
                                    className="px-2.5 py-1.5 rounded-xl bg-emerald-600 text-white text-[11px] font-black"
                                  >
                                    تسكين
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => openUnitForm(u)}
                                  className="p-1.5 rounded-xl text-slate-500 hover:bg-slate-200 dark:hover:bg-surface-700"
                                  aria-label="تعديل الوحدة"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDelete({ type: 'unit', id: u.id, label: u.unit_number })}
                                  className="p-1.5 rounded-xl text-rose-500 hover:bg-rose-500/10"
                                  aria-label="حذف الوحدة"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      ) : (
        /* Tenants Directory Tab */
        <div className="space-y-3">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="بحث باسم المستأجر أو الهاتف أو الهوية..."
                className="w-full rounded-2xl bg-white dark:bg-surface-900 border border-slate-200 dark:border-slate-800 pr-9 pl-3 py-2.5 text-xs font-semibold"
              />
            </div>
            <button
              type="button"
              disabled={units.length === 0}
              onClick={() => openTenantForm()}
              className="px-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-black flex items-center gap-1 shrink-0"
            >
              <UserPlus className="w-4 h-4" />
              <span>مستأجر</span>
            </button>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setTenantStatusTab('active')}
              className={`flex-1 py-2 rounded-xl text-xs font-black border ${
                tenantStatusTab === 'active'
                  ? 'bg-emerald-500/15 border-emerald-500 text-emerald-600 dark:text-emerald-400'
                  : 'bg-white dark:bg-surface-900 border-slate-200 dark:border-slate-800 text-slate-500'
              }`}
            >
              العقود النشطة ({tenants.filter((t) => t.status === 'active').length})
            </button>
            <button
              type="button"
              onClick={() => setTenantStatusTab('ended')}
              className={`flex-1 py-2 rounded-xl text-xs font-black border ${
                tenantStatusTab === 'ended'
                  ? 'bg-slate-800 text-white border-slate-700'
                  : 'bg-white dark:bg-surface-900 border-slate-200 dark:border-slate-800 text-slate-500'
              }`}
            >
              أرشيف السابقين ({tenants.filter((t) => t.status === 'ended').length})
            </button>
          </div>

          {filteredTenants.length === 0 ? (
            <div className="rounded-3xl bg-white dark:bg-surface-900 border border-slate-200 dark:border-slate-800 p-8 text-center text-xs font-bold text-slate-400">
              لا يوجد مستأجرون في هذه القائمة
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredTenants.map((t) => {
                const u = units.find((x) => x.id === t.unit_id);
                const b = u ? buildings.find((x) => x.id === u.building_id) : undefined;
                return (
                  <div
                    key={t.id}
                    className="rounded-3xl bg-white dark:bg-surface-900 border border-slate-200 dark:border-slate-800 p-4 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveTenantDrawerId(t.id)}
                        className="text-right min-w-0 flex-1"
                      >
                        <h3 className="text-sm font-black text-slate-900 dark:text-white truncate">{t.full_name}</h3>
                        <p className="text-xs text-emerald-600 dark:text-emerald-400 font-bold mt-0.5">
                          {b ? `${b.name} - ` : ''}
                          {u?.unit_number || 'وحدة'} • {formatMoney(t.monthly_rent, cur)}
                        </p>
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openTenantForm(t)}
                          className="p-2 rounded-xl bg-slate-100 dark:bg-surface-800 text-slate-600 dark:text-slate-300"
                          aria-label="تعديل بيانات المستأجر"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete({ type: 'tenant', id: t.id, label: t.full_name })}
                          className="p-2 rounded-xl bg-rose-500/10 text-rose-500"
                          aria-label="حذف المستأجر"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-2.5 grid grid-cols-2 gap-2 text-[11px] text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-surface-800/60 rounded-2xl p-2.5">
                      <div className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-emerald-500" />
                        <span>دخول: {formatDateArabic(t.check_in_date)}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-rose-500" />
                        <span>خروج: {t.check_out_date ? formatDateArabic(t.check_out_date) : 'مفتوح'}</span>
                      </div>
                      {t.phone && (
                        <div className="flex items-center gap-1">
                          <Phone className="w-3.5 h-3.5 text-sky-500" />
                          <span dir="ltr">{t.phone}</span>
                        </div>
                      )}
                      {t.id_number && <div>هوية: {t.id_number}</div>}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Building Modal */}
      {buildingModal.open && (
        <div className="no-print fixed inset-0 z-[85] bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleSaveBuilding}
            className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-surface-900 border border-slate-200 dark:border-slate-700 p-5 space-y-3.5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black">{buildingModal.editing ? 'تعديل العمارة' : 'إضافة عمارة / عقار جديد'}</h3>
              <button
                type="button"
                onClick={() => setBuildingModal({ open: false })}
                className="p-1.5 rounded-xl bg-slate-100 dark:bg-surface-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">اسم العمارة أو الموقع *</label>
              <input
                type="text"
                required
                value={bName}
                onChange={(e) => setBName(e.target.value)}
                placeholder="مثال: عمارة النخيل أو محلات السراج"
                className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3.5 py-2.5 text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">اسم صاحب العمارة / المالك (للخزينة والتسليم)</label>
              <input
                type="text"
                value={bOwnerName}
                onChange={(e) => setBOwnerName(e.target.value)}
                placeholder="مثال: الحاج عبدالله أو ورثة..."
                className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3.5 py-2.5 text-sm font-semibold"
              />
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <div className="col-span-2">
                <label className="block text-xs font-bold mb-1">العنوان</label>
                <input
                  type="text"
                  value={bAddress}
                  onChange={(e) => setBAddress(e.target.value)}
                  placeholder="الحي / الشارع"
                  className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">الطوابق</label>
                <input
                  type="number"
                  min="1"
                  value={bFloors}
                  onChange={(e) => setBFloors(e.target.value)}
                  className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3 py-2.5 text-sm font-bold"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">ملاحظات</label>
              <input
                type="text"
                value={bNotes}
                onChange={(e) => setBNotes(e.target.value)}
                className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3.5 py-2.5 text-sm"
              />
            </div>
            <button type="submit" className="w-full py-3 rounded-2xl bg-emerald-600 text-white font-black text-sm">
              حفظ العمارة
            </button>
          </form>
        </div>
      )}

      {/* Unit Modal */}
      {unitModal.open && (
        <div className="no-print fixed inset-0 z-[85] bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleSaveUnit}
            className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-surface-900 border border-slate-200 dark:border-slate-700 p-5 space-y-3.5 shadow-2xl max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black">{unitModal.editing ? 'تعديل الوحدة' : 'إضافة شقة / محل جديد'}</h3>
              <button
                type="button"
                onClick={() => setUnitModal({ open: false })}
                className="p-1.5 rounded-xl bg-slate-100 dark:bg-surface-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {buildings.length > 0 && (
              <div>
                <label className="block text-xs font-bold mb-1">العمارة / العقار</label>
                <select
                  value={uBuildingId}
                  onChange={(e) => setUBuildingId(e.target.value)}
                  className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3 py-2.5 text-sm font-bold"
                >
                  {buildings.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold mb-1">رقم / اسم الوحدة *</label>
                <input
                  type="text"
                  required
                  value={uNumber}
                  onChange={(e) => setUNumber(e.target.value)}
                  placeholder="مثال: شقة 101 أو محل 2"
                  className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3 py-2.5 text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">نوع الوحدة</label>
                <select
                  value={uType}
                  onChange={(e) => setUType(e.target.value as UnitType)}
                  className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3 py-2.5 text-sm font-bold"
                >
                  <option value="apartment">شقة</option>
                  <option value="shop">محل تجاري</option>
                  <option value="office">مكتب</option>
                  <option value="villa">فيلا / منزل</option>
                  <option value="warehouse">مخزن</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold mb-1">الإيجار الشهري ({cur}) *</label>
                <input
                  type="number"
                  inputMode="decimal"
                  required
                  min="0"
                  value={uRent}
                  onChange={(e) => setURent(e.target.value)}
                  placeholder="1500"
                  className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3 py-2.5 text-sm font-black"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">الطابق</label>
                <input
                  type="text"
                  value={uFloor}
                  onChange={(e) => setUFloor(e.target.value)}
                  placeholder="الأرضي / الأول..."
                  className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3 py-2.5 text-sm"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold mb-1">رقم عداد الكهرباء</label>
                <input
                  type="text"
                  value={uElec}
                  onChange={(e) => setUElec(e.target.value)}
                  placeholder="اختياري"
                  className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">رقم عداد المياه</label>
                <input
                  type="text"
                  value={uWater}
                  onChange={(e) => setUWater(e.target.value)}
                  placeholder="اختياري"
                  className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">ملاحظات</label>
              <input
                type="text"
                value={uNotes}
                onChange={(e) => setUNotes(e.target.value)}
                className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs"
              />
            </div>
            <button type="submit" className="w-full py-3 rounded-2xl bg-emerald-600 text-white font-black text-sm">
              حفظ الوحدة
            </button>
          </form>
        </div>
      )}

      {/* Tenant Modal */}
      {tenantModal.open && (
        <div className="no-print fixed inset-0 z-[85] bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleSaveTenant}
            className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-surface-900 border border-slate-200 dark:border-slate-700 p-5 space-y-3 shadow-2xl max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black">
                {tenantModal.editing ? 'تعديل بيانات المستأجر' : 'تسجيل مستأجر وعقد إيجار جديد'}
              </h3>
              <button
                type="button"
                onClick={() => setTenantModal({ open: false })}
                className="p-1.5 rounded-xl bg-slate-100 dark:bg-surface-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">الوحدة (الشقة / المحل) *</label>
              <select
                required
                value={tUnitId}
                onChange={(e) => {
                  const uid = e.target.value;
                  setTUnitId(uid);
                  const found = units.find((u) => u.id === uid);
                  if (found && !tenantModal.editing) {
                    setTRent(String(found.monthly_rent));
                  }
                }}
                className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3 py-2.5 text-sm font-bold"
              >
                {units.map((u) => {
                  const b = buildings.find((x) => x.id === u.building_id);
                  return (
                    <option key={u.id} value={u.id}>
                      {b ? `${b.name} - ` : ''}
                      {u.unit_number} ({formatMoney(u.monthly_rent, cur)})
                    </option>
                  );
                })}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">اسم المستأجر الكامل *</label>
              <input
                type="text"
                required
                value={tName}
                onChange={(e) => setTName(e.target.value)}
                placeholder="الاسم الثلاثي أو اسم الشركة"
                className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3.5 py-2.5 text-sm font-bold"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold mb-1">رقم الهاتف (واتساب)</label>
                <input
                  type="tel"
                  value={tPhone}
                  onChange={(e) => setTPhone(e.target.value)}
                  placeholder="091xxxxxxx"
                  className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3 py-2.5 text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">هاتف بديل</label>
                <input
                  type="tel"
                  value={tAltPhone}
                  onChange={(e) => setTAltPhone(e.target.value)}
                  placeholder="اختياري"
                  className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3 py-2.5 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold text-emerald-600 dark:text-emerald-400 mb-1">
                  تاريخ الدخول *
                </label>
                <input
                  type="date"
                  required
                  value={tCheckIn}
                  onChange={(e) => setTCheckIn(e.target.value)}
                  className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3 py-2.5 text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-rose-500 mb-1">تاريخ الخروج (اختياري)</label>
                <input
                  type="date"
                  value={tCheckOut}
                  onChange={(e) => setTCheckOut(e.target.value)}
                  className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3 py-2.5 text-sm font-bold"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-xs font-bold mb-1">الإيجار ({cur}) *</label>
                <input
                  type="number"
                  inputMode="decimal"
                  required
                  value={tRent}
                  onChange={(e) => setTRent(e.target.value)}
                  className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3 py-2.5 text-sm font-black"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">التأمين ({cur})</label>
                <input
                  type="number"
                  inputMode="decimal"
                  value={tDeposit}
                  onChange={(e) => setTDeposit(e.target.value)}
                  className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3 py-2.5 text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">يوم الاستحقاق</label>
                <input
                  type="number"
                  min="1"
                  max="28"
                  value={tDueDay}
                  onChange={(e) => setTDueDay(e.target.value)}
                  className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3 py-2.5 text-sm font-bold"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-xs font-bold mb-1">رقم الهوية/الجواز</label>
                <input
                  type="text"
                  value={tIdNumber}
                  onChange={(e) => setTIdNumber(e.target.value)}
                  className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-2.5 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">العمل / النشاط</label>
                <input
                  type="text"
                  value={tOccupation}
                  onChange={(e) => setTOccupation(e.target.value)}
                  className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-2.5 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">عدد الأفراد</label>
                <input
                  type="number"
                  min="1"
                  value={tFamilySize}
                  onChange={(e) => setTFamilySize(e.target.value)}
                  className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-2.5 py-2 text-xs font-bold"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">ملاحظات العقد</label>
              <input
                type="text"
                value={tNotes}
                onChange={(e) => setTNotes(e.target.value)}
                placeholder="مثال: شامل المياه أو قراءة العداد عند الدخول"
                className="w-full rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs"
              />
            </div>

            <button type="submit" className="w-full py-3 rounded-2xl bg-emerald-600 text-white font-black text-sm">
              حفظ بيانات المستأجر والعقد
            </button>
          </form>
        </div>
      )}

      <ConfirmModal
        open={Boolean(confirmDelete)}
        title="تأكيد الحذف"
        message={
          confirmDelete
            ? `هل أنت متأكد من حذف (${confirmDelete.label})؟ يمكنك دائماً استرجاع البيانات من النسخ الاحتياطي اليومي.`
            : ''
        }
        confirmLabel="نعم، حذف"
        onConfirm={async () => {
          if (!confirmDelete) return;
          if (confirmDelete.type === 'building') await deleteBuilding(confirmDelete.id);
          else if (confirmDelete.type === 'unit') await deleteUnit(confirmDelete.id);
          else await deleteTenant(confirmDelete.id);
          setConfirmDelete(null);
        }}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
};
