/**
 * GymDeck Owner Mobile - In-Place Staff Roles & Team Governance View
 *
 * Designed to seamlessly embed inside Home/Finance tabs when 'staff-roles' is active,
 * or as a standalone screen (/staff-roles).
 *
 * Features:
 * - Executive Hero Card with obsidian/indigo aura styling & staff payroll/headcount KPIs
 * - 4 Compact KPI Tiles (Staff Roster, Operations, On Duty, Payroll Budget)
 * - Side-by-side search bar and dropdown filter button (All, Operations, Finance, Management, Facilities)
 * - BottomSheet Filter Modal with count badges
 * - Staff Cards with role tags, department pills, shift intervals, call shortcuts, and permission summary
 * - Add Staff Member Modal with Role picker, shift assignment, salary & department selection
 * - Persistent storage with MMKV / local cache mirror (matches desktop gymdeck_staff catalog)
 * - Clean spacing, NO cross button, executive light/dark theme support
 */

import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Animated,
  Modal,
  TouchableWithoutFeedback,
  Alert,
  Linking,
} from 'react-native';
import Svg, { Rect, Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import {
  UserCog,
  Search,
  Plus,
  Filter,
  Phone,
  Mail,
  ChevronDown,
  Check,
  Shield,
  Clock,
  Briefcase,
  Building,
  Key,
  ShieldCheck,
  CheckCircle2,
  Lock,
} from 'lucide-react-native';
import { MMKV } from 'react-native-mmkv';
import { BrandSignatureFooter } from './BrandSignatureFooter';
import { layout } from '../theme';

const staffStorage = new MMKV({ id: 'gymdeck_staff_storage' });
const STORAGE_KEY = 'gymdeck_staff_roster';

export interface StaffItem {
  id: string;
  fullName: string;
  phone: string;
  email?: string;
  roleId: string;
  roleLabel: string;
  department: string;
  shift: string;
  monthlySalary?: number;
  isActive: boolean;
  permissionsCount: number;
}

export const STAFF_ROLES_CATALOG = [
  { id: 'FRONT_DESK', label: 'Front Desk & Reception', dept: 'Operations', color: '#0284C7', perms: 2 },
  { id: 'FLOOR_MANAGER', label: 'Floor Manager / Ops Supervisor', dept: 'Management', color: '#6366F1', perms: 4 },
  { id: 'ACCOUNTANT', label: 'Accountant & Billing Exec', dept: 'Finance', color: '#059669', perms: 3 },
  { id: 'PHYSIOTHERAPIST', label: 'In-House Physiotherapist', dept: 'Wellness', color: '#E11D48', perms: 2 },
  { id: 'MAINTENANCE', label: 'Equipment & Maintenance', dept: 'Facilities', color: '#D97706', perms: 1 },
  { id: 'HOUSEKEEPING', label: 'Housekeeping & Pantry', dept: 'Facilities', color: '#0D9488', perms: 1 },
  { id: 'ADMIN_OFFICER', label: 'General Administrator', dept: 'Management', color: '#7C3AED', perms: 5 },
];

export const DEPARTMENTS_LIST = [
  'All Departments',
  'Operations',
  'Management',
  'Finance',
  'Wellness',
  'Facilities',
];

export const SHIFT_OPTIONS = [
  '06:00 - 14:00 (Morning Shift)',
  '10:00 - 18:30 (General Shift)',
  '13:30 - 22:00 (Evening Shift)',
  'Flexible / Rotational',
];

export interface InPlaceStaffRolesViewProps {
  isDark?: boolean;
  onClose?: () => void;
}

export const InPlaceStaffRolesView: React.FC<InPlaceStaffRolesViewProps> = ({ isDark = false }) => {
  // Load staff state from persistent MMKV
  const [staffList, setStaffList] = useState<StaffItem[]>(() => {
    try {
      const raw = staffStorage.getString(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {
      // ignore
    }
    // Default seed staff to mirror gymdeck_staff catalog if fresh
    return [
      {
        id: 'st-01',
        fullName: 'Rahul Sharma',
        phone: '+91 98112 34567',
        email: 'rahul.frontdesk@gymdeck.io',
        roleId: 'FRONT_DESK',
        roleLabel: 'Front Desk & Reception',
        department: 'Operations',
        shift: '06:00 - 14:00 (Morning Shift)',
        monthlySalary: 22000,
        isActive: true,
        permissionsCount: 2,
      },
      {
        id: 'st-02',
        fullName: 'Pooja Verma',
        phone: '+91 98223 45678',
        email: 'pooja.ops@gymdeck.io',
        roleId: 'FLOOR_MANAGER',
        roleLabel: 'Floor Manager / Ops Supervisor',
        department: 'Management',
        shift: '10:00 - 18:30 (General Shift)',
        monthlySalary: 35000,
        isActive: true,
        permissionsCount: 4,
      },
      {
        id: 'st-03',
        fullName: 'Amit Saxena',
        phone: '+91 98334 56789',
        email: 'accounts@gymdeck.io',
        roleId: 'ACCOUNTANT',
        roleLabel: 'Accountant & Billing Exec',
        department: 'Finance',
        shift: '10:00 - 18:30 (General Shift)',
        monthlySalary: 28000,
        isActive: true,
        permissionsCount: 3,
      },
      {
        id: 'st-04',
        fullName: 'Deepak Yadav',
        phone: '+91 98445 67890',
        roleId: 'MAINTENANCE',
        roleLabel: 'Equipment & Maintenance',
        department: 'Facilities',
        shift: '13:30 - 22:00 (Evening Shift)',
        monthlySalary: 18000,
        isActive: true,
        permissionsCount: 1,
      },
    ];
  });

  // Persist changes
  useEffect(() => {
    try {
      staffStorage.set(STORAGE_KEY, JSON.stringify(staffList));
    } catch (e) {
      // ignore
    }
  }, [staffList]);

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDept, setSelectedDept] = useState('All Departments');
  const [isFilterDropdownOpen, setIsFilterDropdownOpen] = useState(false);

  // Add Staff Modal State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [formName, setFormName] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formRole, setFormRole] = useState(STAFF_ROLES_CATALOG[0]);
  const [formShift, setFormShift] = useState(SHIFT_OPTIONS[0]);
  const [formSalary, setFormSalary] = useState('25000');

  // Animations
  const filterBackdropAnim = useRef(new Animated.Value(0)).current;
  const filterSheetTranslateY = useRef(new Animated.Value(600)).current;
  const addModalBackdropAnim = useRef(new Animated.Value(0)).current;
  const addModalTranslateY = useRef(new Animated.Value(600)).current;

  // Filter Animation
  useEffect(() => {
    if (isFilterDropdownOpen) {
      filterSheetTranslateY.setValue(600);
      Animated.parallel([
        Animated.timing(filterBackdropAnim, { toValue: 1, duration: 240, useNativeDriver: true }),
        Animated.spring(filterSheetTranslateY, { toValue: 0, friction: 9, tension: 75, useNativeDriver: true }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(filterBackdropAnim, { toValue: 0, duration: 180, useNativeDriver: true }),
        Animated.timing(filterSheetTranslateY, { toValue: 600, duration: 220, useNativeDriver: true }),
      ]).start();
    }
  }, [isFilterDropdownOpen]);

  // Add Modal Animation
  useEffect(() => {
    if (isAddModalOpen) {
      addModalTranslateY.setValue(600);
      Animated.parallel([
        Animated.timing(addModalBackdropAnim, { toValue: 1, duration: 240, useNativeDriver: true }),
        Animated.spring(addModalTranslateY, { toValue: 0, friction: 9, tension: 75, useNativeDriver: true }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(addModalBackdropAnim, { toValue: 0, duration: 180, useNativeDriver: true }),
        Animated.timing(addModalTranslateY, { toValue: 600, duration: 220, useNativeDriver: true }),
      ]).start();
    }
  }, [isAddModalOpen]);

  // Filtered dataset
  const filteredStaff = useMemo(() => {
    return staffList.filter((s) => {
      if (selectedDept !== 'All Departments' && s.department !== selectedDept) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = s.fullName.toLowerCase().includes(q);
        const matchPhone = s.phone.includes(q);
        const matchRole = s.roleLabel.toLowerCase().includes(q);
        const matchDept = s.department.toLowerCase().includes(q);
        if (!matchName && !matchPhone && !matchRole && !matchDept) return false;
      }
      return true;
    });
  }, [staffList, selectedDept, searchQuery]);

  // KPIs
  const stats = useMemo(() => {
    const total = staffList.length;
    const active = staffList.filter((s) => s.isActive).length;
    const totalPayroll = staffList.reduce((acc, curr) => acc + (curr.monthlySalary || 0), 0);
    const operationsCount = staffList.filter((s) => s.department === 'Operations').length;
    return { total, active, totalPayroll, operationsCount };
  }, [staffList]);

  // Onboard new staff
  const handleCreateStaff = () => {
    if (!formName.trim()) {
      Alert.alert('Required Field', 'Please enter staff full name.');
      return;
    }
    const cleanPhone = formPhone.replace(/[^0-9+]/g, '');
    if (!cleanPhone || cleanPhone.length < 7) {
      Alert.alert('Required Field', 'Please enter a valid phone number.');
      return;
    }

    const newStaff: StaffItem = {
      id: `st-${Date.now().toString(36)}`,
      fullName: formName.trim(),
      phone: cleanPhone,
      email: formEmail.trim() || undefined,
      roleId: formRole.id,
      roleLabel: formRole.label,
      department: formRole.dept,
      shift: formShift,
      monthlySalary: Number(formSalary) || 20000,
      isActive: true,
      permissionsCount: formRole.perms,
    };

    setStaffList((prev) => [newStaff, ...prev]);
    setIsAddModalOpen(false);
    setFormName('');
    setFormPhone('');
    setFormEmail('');
    Alert.alert('Staff Appointed', `${formName.trim()} has been registered as ${formRole.label}.`);
  };

  const handlePhoneCall = (phoneNumber?: string) => {
    if (!phoneNumber) return;
    Linking.openURL(`tel:${phoneNumber}`).catch(() => {});
  };

  return (
    <View style={[styles.container, { backgroundColor: isDark ? '#090D16' : '#F4F7FB' }]}>
      {/* ── 1. Top Section Header Bar with Action Button (No Cross Button) ── */}
      <View style={styles.topControlBar}>
        <View style={styles.topTitleGroup}>
          <View style={[styles.iconLeadCircle, { backgroundColor: isDark ? '#312E81' : '#EEF2FF', borderColor: isDark ? '#3730A3' : '#C7D2FE' }]}>
            <UserCog size={18} color={isDark ? '#818CF8' : '#4F46E5'} strokeWidth={2.4} />
          </View>
          <View>
            <Text style={[styles.topOverline, { color: isDark ? '#818CF8' : '#4F46E5' }]}>
              WORKFORCE & ACCESS
            </Text>
            <Text style={[styles.topMainHeading, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>
              Staff & Role Access
            </Text>
          </View>
        </View>

        <View style={styles.topActionCluster}>
          <TouchableOpacity
            style={[styles.createRequestBtn, { backgroundColor: isDark ? '#6366F1' : '#4F46E5' }]}
            onPress={() => setIsAddModalOpen(true)}
            activeOpacity={0.85}
          >
            <Plus size={13} color="#FFFFFF" strokeWidth={2.6} />
            <Text style={styles.createRequestBtnText}>Add Staff</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* ── 2. Compact Executive Hero Card ── */}
      <View style={styles.heroOuterWrapper}>
        <View style={[styles.heroCard, { backgroundColor: isDark ? '#0F172A' : '#111827', borderColor: isDark ? '#1E293B' : '#1F2937' }]}>
          {/* Ambient SVG Mesh Depth */}
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            <Svg width="100%" height="100%">
              <Defs>
                <LinearGradient id="staffHeroGrad" x1="0" y1="0" x2="1" y2="1">
                  <Stop offset="0%" stopColor="#1E1B4B" stopOpacity={1} />
                  <Stop offset="50%" stopColor="#312E81" stopOpacity={0.85} />
                  <Stop offset="100%" stopColor="#0F172A" stopOpacity={0.95} />
                </LinearGradient>
              </Defs>
              <Rect width="100%" height="100%" fill="url(#staffHeroGrad)" rx={18} />
              <Circle cx="88%" cy="18%" r="70" fill="none" stroke="rgba(129, 140, 248, 0.12)" strokeWidth={1.5} />
              <Circle cx="88%" cy="18%" r="45" fill="none" stroke="rgba(129, 140, 248, 0.08)" strokeWidth={1} />
            </Svg>
          </View>

          {/* Top Status & Role Governance Badges */}
          <View style={styles.heroTopRow}>
            <View style={styles.heroBadgeRow}>
              <View style={[styles.heroStatusDot, { backgroundColor: '#818CF8' }]} />
              <Text style={styles.heroStatusTag}>FACILITY WORKFORCE DESK</Text>
            </View>
            <View style={styles.heroProtectionPill}>
              <ShieldCheck size={11} color="#818CF8" strokeWidth={2.4} />
              <Text style={styles.heroProtectionText}>RBAC ENFORCED</Text>
            </View>
          </View>

          {/* Numerical Focus */}
          <View style={styles.heroMetricRow}>
            <View>
              <Text style={styles.heroBigNumber}>{stats.active}</Text>
              <Text style={styles.heroSubLabel}>Active Personnel On Roster</Text>
            </View>
            <View style={styles.heroRightBadge}>
              <Text style={styles.heroRevenueTag}>ESTIMATED PAYROLL</Text>
              <Text style={styles.heroRevenueAmount}>₹{stats.totalPayroll.toLocaleString('en-IN')}/mo</Text>
            </View>
          </View>

          {/* Bottom Micro Metrics Bar */}
          <View style={styles.heroBottomStrip}>
            <View style={styles.heroStripCol}>
              <Text style={styles.heroStripLabel}>HEADCOUNT</Text>
              <Text style={styles.heroStripValue}>{stats.total} Employees</Text>
            </View>
            <View style={styles.heroStripDivider} />
            <View style={styles.heroStripCol}>
              <Text style={styles.heroStripLabel}>OPERATIONS</Text>
              <Text style={styles.heroStripValue}>{stats.operationsCount} Front Desk</Text>
            </View>
            <View style={styles.heroStripDivider} />
            <View style={styles.heroStripCol}>
              <Text style={styles.heroStripLabel}>COMPLIANCE</Text>
              <Text style={[styles.heroStripValue, { color: '#34D399' }]}>100% Verified</Text>
            </View>
          </View>
        </View>
      </View>

      {/* ── 3. Four Compact KPI Metric Tiles ── */}
      <View style={styles.kpiGridRow}>
        <View style={[styles.kpiTileCard, { backgroundColor: isDark ? '#0F172A' : '#FFFFFF', borderColor: isDark ? '#1E293B' : '#E2E8F0' }]}>
          <View style={styles.kpiTopRow}>
            <Text style={[styles.kpiLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>STAFF</Text>
            <View style={[styles.kpiIconWrap, { backgroundColor: isDark ? 'rgba(99, 102, 241, 0.15)' : '#EEF2FF' }]}>
              <UserCog size={12} color="#6366F1" strokeWidth={2.4} />
            </View>
          </View>
          <Text style={[styles.kpiValue, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>{stats.total}</Text>
          <Text style={[styles.kpiSubtext, { color: isDark ? '#64748B' : '#94A3B8' }]}>Total team</Text>
        </View>

        <View style={[styles.kpiTileCard, { backgroundColor: isDark ? '#0F172A' : '#FFFFFF', borderColor: isDark ? '#1E293B' : '#E2E8F0' }]}>
          <View style={styles.kpiTopRow}>
            <Text style={[styles.kpiLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>ON DUTY</Text>
            <View style={[styles.kpiIconWrap, { backgroundColor: isDark ? 'rgba(16, 185, 129, 0.15)' : '#DCFCE7' }]}>
              <CheckCircle2 size={12} color="#10B981" strokeWidth={2.4} />
            </View>
          </View>
          <Text style={[styles.kpiValue, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>{stats.active}</Text>
          <Text style={[styles.kpiSubtext, { color: isDark ? '#64748B' : '#94A3B8' }]}>Active shift</Text>
        </View>

        <View style={[styles.kpiTileCard, { backgroundColor: isDark ? '#0F172A' : '#FFFFFF', borderColor: isDark ? '#1E293B' : '#E2E8F0' }]}>
          <View style={styles.kpiTopRow}>
            <Text style={[styles.kpiLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>DEPTS</Text>
            <View style={[styles.kpiIconWrap, { backgroundColor: isDark ? 'rgba(14, 165, 233, 0.15)' : '#E0F2FE' }]}>
              <Building size={12} color="#0284C7" strokeWidth={2.4} />
            </View>
          </View>
          <Text style={[styles.kpiValue, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>5</Text>
          <Text style={[styles.kpiSubtext, { color: isDark ? '#64748B' : '#94A3B8' }]}>Divisions</Text>
        </View>

        <View style={[styles.kpiTileCard, { backgroundColor: isDark ? '#0F172A' : '#FFFFFF', borderColor: isDark ? '#1E293B' : '#E2E8F0' }]}>
          <View style={styles.kpiTopRow}>
            <Text style={[styles.kpiLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>ROLES</Text>
            <View style={[styles.kpiIconWrap, { backgroundColor: isDark ? 'rgba(245, 158, 11, 0.15)' : '#FEF3C7' }]}>
              <Key size={12} color="#D97706" strokeWidth={2.4} />
            </View>
          </View>
          <Text style={[styles.kpiValue, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>7</Text>
          <Text style={[styles.kpiSubtext, { color: isDark ? '#64748B' : '#94A3B8' }]}>Access tiers</Text>
        </View>
      </View>

      {/* ── 4. Unified Compact Search & Dropdown Filter Row ── */}
      <View style={styles.searchFilterRow}>
        {/* Search Bar on the left */}
        <View
          style={[
            styles.searchBox,
            {
              backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
              borderColor: isDark ? '#334155' : '#E2E8F0',
            },
          ]}
        >
          <Search size={15} color={isDark ? '#64748B' : '#94A3B8'} strokeWidth={2.2} />
          <TextInput
            style={[styles.searchInput, { color: isDark ? '#FFFFFF' : '#0F172A' }]}
            placeholder="Search name, role, department..."
            placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoCorrect={false}
          />
        </View>

        {/* Dropdown Filter Button */}
        <TouchableOpacity
          style={[
            styles.filterDropdownTrigger,
            {
              backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
              borderColor: selectedDept !== 'All Departments' ? '#6366F1' : isDark ? '#334155' : '#E2E8F0',
            },
          ]}
          onPress={() => setIsFilterDropdownOpen(true)}
          activeOpacity={0.75}
        >
          <View style={styles.filterTriggerInner}>
            <Filter size={14} color={selectedDept !== 'All Departments' ? '#6366F1' : isDark ? '#CBD5E1' : '#475569'} strokeWidth={2.2} />
            <Text
              style={[
                styles.filterDropdownLabel,
                { color: selectedDept !== 'All Departments' ? '#6366F1' : isDark ? '#CBD5E1' : '#334155' },
              ]}
              numberOfLines={1}
            >
              {selectedDept}
            </Text>
            <ChevronDown size={12} color={isDark ? '#94A3B8' : '#64748B'} strokeWidth={2.4} />
          </View>
        </TouchableOpacity>
      </View>

      {/* ── 5. Main Staff Cards Stream ── */}
      <View style={styles.cardListContainer}>
        {filteredStaff.length === 0 ? (
          <View style={[styles.emptyBox, { backgroundColor: isDark ? '#0F172A' : '#FFFFFF', borderColor: isDark ? '#1E293B' : '#E2E8F0' }]}>
            <UserCog size={36} color={isDark ? '#334155' : '#CBD5E1'} strokeWidth={1.8} />
            <Text style={[styles.emptyTitle, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
              No Staff Found
            </Text>
            <Text style={[styles.emptySub, { color: isDark ? '#94A3B8' : '#64748B' }]}>
              {searchQuery ? 'Try clearing your search query or reset filter options.' : 'Onboard your first facility staff member or reception team.'}
            </Text>
            <TouchableOpacity
              style={[styles.emptyCta, { backgroundColor: isDark ? '#6366F1' : '#4F46E5' }]}
              onPress={() => setIsAddModalOpen(true)}
            >
              <Plus size={13} color="#FFFFFF" strokeWidth={2.6} />
              <Text style={styles.emptyCtaText}>Add First Staff</Text>
            </TouchableOpacity>
          </View>
        ) : (
          filteredStaff.map((staff) => {
            const initials = staff.fullName
              ? staff.fullName
                  .split(' ')
                  .map((p) => p[0])
                  .slice(0, 2)
                  .join('')
                  .toUpperCase()
              : 'ST';

            return (
              <View
                key={staff.id}
                style={[
                  styles.staffCard,
                  {
                    backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                    borderColor: isDark ? '#1E293B' : '#E2E8F0',
                  },
                ]}
              >
                {/* Header Row */}
                <View style={styles.staffCardHeader}>
                  <View style={styles.staffAvatarBlock}>
                    <View style={[styles.staffAvatar, { backgroundColor: isDark ? '#1E1B4B' : '#EEF2FF' }]}>
                      <Text style={[styles.staffAvatarText, { color: isDark ? '#818CF8' : '#4F46E5' }]}>
                        {initials}
                      </Text>
                    </View>
                    <View style={styles.staffIdentityText}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Text style={[styles.staffName, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>
                          {staff.fullName}
                        </Text>
                        <View style={[styles.deptPill, { backgroundColor: isDark ? '#1E293B' : '#F1F5F9' }]}>
                          <Text style={[styles.deptPillText, { color: isDark ? '#94A3B8' : '#475569' }]}>
                            {staff.department}
                          </Text>
                        </View>
                      </View>
                      <Text style={[styles.staffRole, { color: isDark ? '#818CF8' : '#4F46E5' }]}>
                        {staff.roleLabel}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* Shift & Access Row */}
                <View style={[styles.staffDetailsRow, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC' }]}>
                  <View style={styles.staffDetailItem}>
                    <Text style={[styles.staffDetailLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                      WORKING SHIFT
                    </Text>
                    <Text style={[styles.staffDetailValue, { color: isDark ? '#F8FAFC' : '#0F172A' }]} numberOfLines={1}>
                      {staff.shift.split('(')[0].trim()}
                    </Text>
                  </View>
                  <View style={styles.staffDetailDivider} />
                  <View style={styles.staffDetailItem}>
                    <Text style={[styles.staffDetailLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                      RBAC PERMISSIONS
                    </Text>
                    <Text style={[styles.staffDetailValue, { color: isDark ? '#34D399' : '#059669' }]}>
                      {staff.permissionsCount} Policies Active
                    </Text>
                  </View>
                  <View style={styles.staffDetailDivider} />
                  <View style={styles.staffDetailItem}>
                    <Text style={[styles.staffDetailLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                      COMPENSATION
                    </Text>
                    <Text style={[styles.staffDetailValue, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
                      ₹{(staff.monthlySalary || 0).toLocaleString('en-IN')}
                    </Text>
                  </View>
                </View>

                {/* Action Footer */}
                <View style={styles.staffActionFooter}>
                  <TouchableOpacity
                    style={[styles.phoneBtn, { backgroundColor: isDark ? '#1E293B' : '#F1F5F9', borderColor: isDark ? '#334155' : '#E2E8F0' }]}
                    onPress={() => handlePhoneCall(staff.phone)}
                    activeOpacity={0.75}
                  >
                    <Phone size={13} color={isDark ? '#818CF8' : '#4F46E5'} strokeWidth={2.4} />
                    <Text style={[styles.phoneBtnText, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
                      {staff.phone}
                    </Text>
                  </TouchableOpacity>

                  <View
                    style={[
                      styles.permissionPill,
                      {
                        backgroundColor: isDark ? 'rgba(99, 102, 241, 0.15)' : '#EEF2FF',
                        borderColor: isDark ? '#312E81' : '#C7D2FE',
                      },
                    ]}
                  >
                    <Lock size={11} color={isDark ? '#818CF8' : '#4F46E5'} strokeWidth={2.4} />
                    <Text style={[styles.permissionPillText, { color: isDark ? '#818CF8' : '#4F46E5' }]}>
                      Verified Access
                    </Text>
                  </View>
                </View>
              </View>
            );
          })
        )}
      </View>

      {/* Brand Signature Footer with ample clearance */}
      <View style={{ marginTop: 28, marginBottom: 16 }}>
        <BrandSignatureFooter isDark={isDark} />
      </View>

      {/* ── 6. BottomSheet Filter Modal ── */}
      {isFilterDropdownOpen && (
      <Modal visible={isFilterDropdownOpen} transparent animationType="none" onRequestClose={() => setIsFilterDropdownOpen(false)}>
        <View style={styles.modalRoot} pointerEvents="box-none">
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: filterBackdropAnim, backgroundColor: 'rgba(0,0,0,0.5)' }]}>
            <TouchableWithoutFeedback onPress={() => setIsFilterDropdownOpen(false)}>
              <View style={StyleSheet.absoluteFill} />
            </TouchableWithoutFeedback>
          </Animated.View>

          <Animated.View
            style={[
              styles.sheetContainer,
              {
                transform: [{ translateY: filterSheetTranslateY }],
                backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                borderColor: isDark ? '#1E293B' : '#E2E8F0',
              },
            ]}
          >
            <View style={styles.sheetHandle} />
            <Text style={[styles.sheetTitle, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>Filter by Department</Text>
            <Text style={[styles.sheetSubtitle, { color: isDark ? '#94A3B8' : '#64748B' }]}>Select organizational division</Text>

            <View style={{ marginTop: 14, gap: 8 }}>
              {DEPARTMENTS_LIST.map((dept) => {
                const isSelected = selectedDept === dept;
                const count = dept === 'All Departments' ? staffList.length : staffList.filter((s) => s.department === dept).length;

                return (
                  <TouchableOpacity
                    key={dept}
                    style={[
                      styles.sheetOptionRow,
                      {
                        backgroundColor: isSelected
                          ? isDark ? '#1E1B4B' : '#EEF2FF'
                          : isDark ? '#1E293B' : '#F8FAFC',
                        borderColor: isSelected ? '#6366F1' : isDark ? '#334155' : '#E2E8F0',
                      },
                    ]}
                    onPress={() => {
                      setSelectedDept(dept);
                      setIsFilterDropdownOpen(false);
                    }}
                  >
                    <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                      <Text style={[styles.sheetOptLabel, { color: isSelected ? '#6366F1' : isDark ? '#FFFFFF' : '#0F172A' }]}>
                        {dept}
                      </Text>
                      <View style={[styles.filterCountBadge, { backgroundColor: isSelected ? '#6366F1' : isDark ? '#334155' : '#E2E8F0' }]}>
                        <Text style={[styles.filterCountText, { color: isSelected ? '#FFFFFF' : isDark ? '#94A3B8' : '#475569' }]}>
                          {count}
                        </Text>
                      </View>
                    </View>
                    {isSelected && <Check size={16} color="#6366F1" strokeWidth={2.8} style={{ marginLeft: 8 }} />}
                  </TouchableOpacity>
                );
              })}
            </View>
          </Animated.View>
        </View>
      </Modal>
      )}

      {/* ── 7. Add Staff Modal ── */}
      {isAddModalOpen && (
      <Modal visible={isAddModalOpen} transparent animationType="none" onRequestClose={() => setIsAddModalOpen(false)}>
        <View style={styles.modalRoot} pointerEvents="box-none">
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: addModalBackdropAnim, backgroundColor: 'rgba(0,0,0,0.5)' }]}>
            <TouchableWithoutFeedback onPress={() => setIsAddModalOpen(false)}>
              <View style={StyleSheet.absoluteFill} />
            </TouchableWithoutFeedback>
          </Animated.View>

          <Animated.View
            style={[
              styles.sheetContainer,
              {
                maxHeight: '88%',
                transform: [{ translateY: addModalTranslateY }],
                backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                borderColor: isDark ? '#1E293B' : '#E2E8F0',
              },
            ]}
          >
            <View style={styles.sheetHandle} />
            <Text style={[styles.sheetTitle, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>Appoint Staff Member</Text>
            <Text style={[styles.sheetSubtitle, { color: isDark ? '#94A3B8' : '#64748B' }]}>Assign role, shift, and permission tier</Text>

            <ScrollView
              showsVerticalScrollIndicator={false}
              nestedScrollEnabled
              keyboardShouldPersistTaps="handled"
              style={{ marginTop: 14 }}
            >
              <View style={{ gap: 12 }}>
                <View>
                  <Text style={[styles.inputLabel, { color: isDark ? '#94A3B8' : '#475569' }]}>FULL NAME *</Text>
                  <TextInput
                    style={[styles.textInput, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0', color: isDark ? '#FFFFFF' : '#0F172A' }]}
                    placeholder="e.g. Ramesh Chandra"
                    placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                    value={formName}
                    onChangeText={setFormName}
                  />
                </View>

                <View>
                  <Text style={[styles.inputLabel, { color: isDark ? '#94A3B8' : '#475569' }]}>CONTACT PHONE *</Text>
                  <TextInput
                    style={[styles.textInput, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0', color: isDark ? '#FFFFFF' : '#0F172A' }]}
                    placeholder="+91 98765 43210"
                    placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                    keyboardType="phone-pad"
                    value={formPhone}
                    onChangeText={setFormPhone}
                  />
                </View>

                <View>
                  <Text style={[styles.inputLabel, { color: isDark ? '#94A3B8' : '#475569' }]}>EMAIL ADDRESS</Text>
                  <TextInput
                    style={[styles.textInput, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0', color: isDark ? '#FFFFFF' : '#0F172A' }]}
                    placeholder="staff@gymdeck.io"
                    placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    value={formEmail}
                    onChangeText={setFormEmail}
                  />
                </View>

                <View>
                  <Text style={[styles.inputLabel, { color: isDark ? '#94A3B8' : '#475569' }]}>ASSIGN ROLE</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexDirection: 'row', marginTop: 4 }}>
                    {STAFF_ROLES_CATALOG.map((role) => {
                      const isSel = formRole.id === role.id;
                      return (
                        <TouchableOpacity
                          key={role.id}
                          style={[
                            styles.roleChip,
                            {
                              backgroundColor: isSel ? '#4F46E5' : isDark ? '#1E293B' : '#F1F5F9',
                              borderColor: isSel ? '#4F46E5' : isDark ? '#334155' : '#E2E8F0',
                            },
                          ]}
                          onPress={() => setFormRole(role)}
                        >
                          <Text style={[styles.roleChipText, { color: isSel ? '#FFFFFF' : isDark ? '#CBD5E1' : '#475569' }]}>
                            {role.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>

                <View>
                  <Text style={[styles.inputLabel, { color: isDark ? '#94A3B8' : '#475569' }]}>SHIFT SCHEDULE</Text>
                  <View style={{ gap: 6 }}>
                    {SHIFT_OPTIONS.map((shift) => {
                      const isSel = formShift === shift;
                      return (
                        <TouchableOpacity
                          key={shift}
                          style={[
                            styles.shiftRow,
                            {
                              backgroundColor: isSel ? (isDark ? '#1E1B4B' : '#EEF2FF') : (isDark ? '#1E293B' : '#F8FAFC'),
                              borderColor: isSel ? '#6366F1' : (isDark ? '#334155' : '#E2E8F0'),
                            },
                          ]}
                          onPress={() => setFormShift(shift)}
                        >
                          <Clock size={13} color={isSel ? '#6366F1' : '#64748B'} strokeWidth={2.2} />
                          <Text style={[styles.shiftText, { color: isSel ? '#6366F1' : (isDark ? '#CBD5E1' : '#334155') }]}>
                            {shift}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>

                <View>
                  <Text style={[styles.inputLabel, { color: isDark ? '#94A3B8' : '#475569' }]}>MONTHLY SALARY (₹)</Text>
                  <TextInput
                    style={[styles.textInput, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0', color: isDark ? '#FFFFFF' : '#0F172A' }]}
                    placeholder="25000"
                    placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                    keyboardType="numeric"
                    value={formSalary}
                    onChangeText={setFormSalary}
                  />
                </View>

                <TouchableOpacity
                  style={[styles.submitStaffBtn, { backgroundColor: isDark ? '#6366F1' : '#4F46E5' }]}
                  onPress={handleCreateStaff}
                >
                  <Plus size={15} color="#FFFFFF" strokeWidth={2.6} />
                  <Text style={styles.submitStaffBtnText}>Onboard Staff Member</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </Animated.View>
        </View>
      </Modal>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingTop: 48,
    paddingBottom: layout.bottomNavHeight + 64,
  },

  /* 1. Top Section Header Bar */
  topControlBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  topTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  iconLeadCircle: {
    width: 36,
    height: 36,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topOverline: {
    fontSize: 8.5,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  topMainHeading: {
    fontSize: 17,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  topActionCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  createRequestBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 9,
    shadowColor: '#4F46E5',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 4,
    elevation: 2,
  },
  createRequestBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.1,
  },

  /* 2. Hero Card */
  heroOuterWrapper: {
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  heroCard: {
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
    shadowColor: '#312E81',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 3,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    zIndex: 2,
  },
  heroBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  heroStatusDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  heroStatusTag: {
    fontSize: 9,
    fontWeight: '800',
    color: '#818CF8',
    letterSpacing: 0.8,
  },
  heroProtectionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 2.5,
    borderRadius: 5,
    backgroundColor: 'rgba(129, 140, 248, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(129, 140, 248, 0.25)',
  },
  heroProtectionText: {
    fontSize: 8.5,
    fontWeight: '800',
    color: '#818CF8',
    letterSpacing: 0.4,
  },
  heroMetricRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginBottom: 12,
    zIndex: 2,
  },
  heroBigNumber: {
    fontSize: 32,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: -1,
    lineHeight: 36,
  },
  heroSubLabel: {
    fontSize: 10.5,
    fontWeight: '500',
    color: '#94A3B8',
    marginTop: 2,
  },
  heroRightBadge: {
    alignItems: 'flex-end',
  },
  heroRevenueTag: {
    fontSize: 8,
    fontWeight: '800',
    color: '#94A3B8',
    letterSpacing: 0.5,
  },
  heroRevenueAmount: {
    fontSize: 15,
    fontWeight: '900',
    color: '#F8FAFC',
    marginTop: 1,
  },
  heroBottomStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 9,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
    zIndex: 2,
  },
  heroStripCol: {
    flex: 1,
    alignItems: 'center',
  },
  heroStripDivider: {
    width: 1,
    height: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  heroStripLabel: {
    fontSize: 8,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.5,
  },
  heroStripValue: {
    fontSize: 11,
    fontWeight: '800',
    color: '#F8FAFC',
    marginTop: 2,
  },

  /* 3. KPI Grid Row */
  kpiGridRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 8,
    marginBottom: 12,
  },
  kpiTileCard: {
    flex: 1,
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
  },
  kpiTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  kpiLabel: {
    fontSize: 8.5,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  kpiIconWrap: {
    width: 20,
    height: 20,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiValue: {
    fontSize: 17,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  kpiSubtext: {
    fontSize: 8,
    fontWeight: '600',
    marginTop: 1,
  },

  /* 4. Search & Filter Bar */
  searchFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    gap: 8,
    marginBottom: 14,
  },
  searchBox: {
    flex: 1,
    height: 42,
    borderRadius: 11,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 12.5,
    paddingVertical: 0,
  },
  filterDropdownTrigger: {
    height: 42,
    borderRadius: 11,
    borderWidth: 1,
    paddingHorizontal: 11,
    justifyContent: 'center',
  },
  filterTriggerInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  filterDropdownLabel: {
    fontSize: 11.5,
    fontWeight: '700',
  },

  /* 5. Staff Cards */
  cardListContainer: {
    paddingHorizontal: 16,
    gap: 10,
  },
  staffCard: {
    borderRadius: 15,
    padding: 13,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1.5 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  staffCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  staffAvatarBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  staffAvatar: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  staffAvatarText: {
    fontSize: 14,
    fontWeight: '900',
  },
  staffIdentityText: {
    flex: 1,
  },
  staffName: {
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  deptPill: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 4,
  },
  deptPillText: {
    fontSize: 8.5,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  staffRole: {
    fontSize: 11,
    fontWeight: '700',
    marginTop: 2,
  },
  staffDetailsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 9,
    marginBottom: 10,
  },
  staffDetailItem: {
    flex: 1,
    alignItems: 'center',
  },
  staffDetailDivider: {
    width: 1,
    height: 18,
    backgroundColor: 'rgba(150, 150, 150, 0.15)',
  },
  staffDetailLabel: {
    fontSize: 7.5,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  staffDetailValue: {
    fontSize: 11,
    fontWeight: '800',
    marginTop: 1,
  },
  staffActionFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  phoneBtn: {
    flex: 1,
    height: 32,
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 8,
  },
  phoneBtnText: {
    fontSize: 11,
    fontWeight: '700',
  },
  permissionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 32,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
  },
  permissionPillText: {
    fontSize: 10.5,
    fontWeight: '800',
  },

  /* Empty State */
  emptyBox: {
    padding: 30,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  emptySub: {
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 17,
  },
  emptyCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 9,
    marginTop: 6,
  },
  emptyCtaText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
  },

  /* BottomSheet */
  modalRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderWidth: 1,
    padding: 18,
    paddingBottom: 36,
  },
  sheetHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#94A3B8',
    alignSelf: 'center',
    marginBottom: 12,
  },
  sheetTitle: {
    fontSize: 17,
    fontWeight: '900',
  },
  sheetSubtitle: {
    fontSize: 11.5,
    marginTop: 2,
  },
  sheetOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 11,
    borderWidth: 1,
  },
  sheetOptLabel: {
    fontSize: 13,
    fontWeight: '800',
  },
  filterCountBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  filterCountText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  inputLabel: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  textInput: {
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 13,
  },
  roleChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    marginRight: 6,
  },
  roleChipText: {
    fontSize: 11,
    fontWeight: '700',
  },
  shiftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 9,
    borderRadius: 9,
    borderWidth: 1,
  },
  shiftText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  submitStaffBtn: {
    height: 44,
    borderRadius: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 10,
  },
  submitStaffBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
