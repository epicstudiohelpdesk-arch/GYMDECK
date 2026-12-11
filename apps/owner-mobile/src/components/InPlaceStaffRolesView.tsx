/**
 * GymDeck Owner Mobile - In-Place Staff Roles & Team Governance View
 *
 * Clean, modern, bold, non-clumsy executive layout with zero mock data.
 * Stores real appointed staff members in MMKV ('gymdeck_staff_roster').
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
import {
  UserCog,
  Search,
  Plus,
  Filter,
  Phone,
  ChevronDown,
  Check,
  Clock,
  Building,
  Users,
  IndianRupee,
  X,
  Trash2,
} from 'lucide-react-native';
import { MMKV } from 'react-native-mmkv';
import { BrandSignatureFooter } from './BrandSignatureFooter';
import { layout } from '../theme';

const staffStorage = new MMKV({ id: 'gymdeck_staff_storage' });
const STORAGE_KEY = 'gymdeck_staff_roster';
const LEGACY_MOCK_IDS = new Set(['st-01', 'st-02', 'st-03', 'st-04']);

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
  { id: 'FRONT_DESK', label: 'Front Desk & Reception', dept: 'Operations', perms: 2 },
  { id: 'FLOOR_MANAGER', label: 'Floor Manager / Ops Supervisor', dept: 'Management', perms: 4 },
  { id: 'ACCOUNTANT', label: 'Accountant & Billing Exec', dept: 'Finance', perms: 3 },
  { id: 'PHYSIOTHERAPIST', label: 'In-House Physiotherapist', dept: 'Wellness', perms: 2 },
  { id: 'MAINTENANCE', label: 'Equipment & Maintenance', dept: 'Facilities', perms: 1 },
  { id: 'HOUSEKEEPING', label: 'Housekeeping & Pantry', dept: 'Facilities', perms: 1 },
  { id: 'ADMIN_OFFICER', label: 'General Administrator', dept: 'Management', perms: 5 },
];

export const DEPARTMENTS_LIST = [
  { id: 'All Departments', label: 'All Departments', desc: 'Entire facility staff roster' },
  { id: 'Operations', label: 'Operations', desc: 'Front desk & member reception' },
  { id: 'Management', label: 'Management', desc: 'Floor supervisors & administrators' },
  { id: 'Finance', label: 'Finance', desc: 'Billing & accounting personnel' },
  { id: 'Wellness', label: 'Wellness', desc: 'Physiotherapy & recovery specialists' },
  { id: 'Facilities', label: 'Facilities', desc: 'Maintenance & housekeeping crew' },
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
  // Load real staff state from persistent MMKV (no mock/seed records)
  const [staffList, setStaffList] = useState<StaffItem[]>(() => {
    try {
      const raw = staffStorage.getString(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed.filter((item) => item && !LEGACY_MOCK_IDS.has(item.id));
        }
      }
    } catch {
      // ignore
    }
    return [];
  });

  // Persist changes
  useEffect(() => {
    try {
      staffStorage.set(STORAGE_KEY, JSON.stringify(staffList));
    } catch {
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
  const [formSalary, setFormSalary] = useState('');

  // Animations
  const filterBackdropAnim = useRef(new Animated.Value(0)).current;
  const filterSheetTranslateY = useRef(new Animated.Value(600)).current;
  const addModalBackdropAnim = useRef(new Animated.Value(0)).current;
  const addModalTranslateY = useRef(new Animated.Value(600)).current;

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
    const totalPayroll = staffList.reduce((acc, curr) => acc + (curr.monthlySalary || 0), 0);
    return { total, totalPayroll };
  }, [staffList]);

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
      id: `staff-${Date.now().toString(36)}`,
      fullName: formName.trim(),
      phone: cleanPhone,
      email: formEmail.trim() || undefined,
      roleId: formRole.id,
      roleLabel: formRole.label,
      department: formRole.dept,
      shift: formShift,
      monthlySalary: Number(formSalary) || 0,
      isActive: true,
      permissionsCount: formRole.perms,
    };

    setStaffList((prev) => [newStaff, ...prev]);
    setIsAddModalOpen(false);
    setFormName('');
    setFormPhone('');
    setFormEmail('');
    setFormSalary('');
  };

  const handleDeleteStaff = (staff: StaffItem) => {
    Alert.alert('Remove Staff', `Remove ${staff.fullName} from the staff roster?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => setStaffList((prev) => prev.filter((item) => item.id !== staff.id)),
      },
    ]);
  };

  const handlePhoneCall = (phoneNumber?: string) => {
    if (!phoneNumber) return;
    Linking.openURL(`tel:${phoneNumber}`).catch(() => {});
  };

  return (
    <View style={[styles.container, { backgroundColor: isDark ? '#090D16' : '#F8FAFC' }]}>
      {/* ── 1. Top Section Header Bar ── */}
      <View style={styles.topControlBar}>
        <View style={styles.topTitleGroup}>
          <View
            style={[
              styles.iconLeadCircle,
              {
                backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
                borderColor: isDark ? '#334155' : '#E2E8F0',
              },
            ]}
          >
            <UserCog size={18} color={isDark ? '#F8FAFC' : '#0F172A'} strokeWidth={2.4} />
          </View>
          <View>
            <Text style={[styles.topOverline, { color: isDark ? '#94A3B8' : '#64748B' }]}>
              WORKFORCE &amp; ACCESS
            </Text>
            <Text style={[styles.topMainHeading, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>
              Staff &amp; Role Access
            </Text>
          </View>
        </View>

        <TouchableOpacity
          style={[styles.addStaffBtn, { backgroundColor: isDark ? '#FFFFFF' : '#0F172A' }]}
          onPress={() => setIsAddModalOpen(true)}
          activeOpacity={0.85}
        >
          <Plus size={14} color={isDark ? '#0F172A' : '#FFFFFF'} strokeWidth={2.8} />
          <Text style={[styles.addStaffBtnText, { color: isDark ? '#0F172A' : '#FFFFFF' }]}>
            Add Staff
          </Text>
        </TouchableOpacity>
      </View>

      {/* ── 2. Clean 2-Column Bold KPI Row ── */}
      <View style={styles.kpiRow}>
        <View
          style={[
            styles.kpiCard,
            {
              backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
              borderColor: isDark ? '#1E293B' : '#E2E8F0',
            },
          ]}
        >
          <View style={styles.kpiTopRow}>
            <Text style={[styles.kpiLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>TOTAL STAFF</Text>
            <Users size={15} color={isDark ? '#CBD5E1' : '#0F172A'} strokeWidth={2.2} />
          </View>
          <Text style={[styles.kpiValue, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>{stats.total}</Text>
          <Text style={[styles.kpiSubtext, { color: isDark ? '#64748B' : '#94A3B8' }]}>
            Appointed team members
          </Text>
        </View>

        <View
          style={[
            styles.kpiCard,
            {
              backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
              borderColor: isDark ? '#1E293B' : '#E2E8F0',
            },
          ]}
        >
          <View style={styles.kpiTopRow}>
            <Text style={[styles.kpiLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>MONTHLY PAYROLL</Text>
            <IndianRupee size={15} color={isDark ? '#CBD5E1' : '#0F172A'} strokeWidth={2.2} />
          </View>
          <Text style={[styles.kpiValue, { color: isDark ? '#FFFFFF' : '#0F172A' }]} numberOfLines={1}>
            ₹{stats.totalPayroll.toLocaleString('en-IN')}
          </Text>
          <Text style={[styles.kpiSubtext, { color: isDark ? '#64748B' : '#94A3B8' }]}>
            Active staff commitment
          </Text>
        </View>
      </View>

      {/* ── 3. Search & Filter Row ── */}
      <View style={styles.searchFilterRow}>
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
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <X size={14} color="#94A3B8" strokeWidth={2.4} />
            </TouchableOpacity>
          )}
        </View>

        <TouchableOpacity
          style={[
            styles.filterTriggerBtn,
            {
              backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
              borderColor: selectedDept !== 'All Departments' ? '#F97316' : isDark ? '#334155' : '#E2E8F0',
            },
          ]}
          onPress={() => setIsFilterDropdownOpen(true)}
          activeOpacity={0.8}
        >
          <View style={styles.filterTriggerInner}>
            <Filter
              size={15}
              color={selectedDept !== 'All Departments' ? '#F97316' : isDark ? '#CBD5E1' : '#334155'}
              strokeWidth={2.2}
            />
            <Text
              style={[
                styles.filterTriggerText,
                {
                  color: selectedDept !== 'All Departments' ? '#EA580C' : isDark ? '#FFFFFF' : '#0F172A',
                  fontWeight: selectedDept !== 'All Departments' ? '800' : '700',
                },
              ]}
              numberOfLines={1}
            >
              {selectedDept === 'All Departments' ? 'Filter' : selectedDept}
            </Text>
            <ChevronDown
              size={14}
              color={selectedDept !== 'All Departments' ? '#EA580C' : '#94A3B8'}
              strokeWidth={2.4}
            />
          </View>
        </TouchableOpacity>
      </View>

      {/* ── 4. Staff Cards Stream ── */}
      <View style={styles.cardListContainer}>
        {filteredStaff.length === 0 ? (
          <View
            style={[
              styles.emptyBox,
              {
                backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                borderColor: isDark ? '#1E293B' : '#E2E8F0',
              },
            ]}
          >
            <UserCog size={36} color={isDark ? '#475569' : '#94A3B8'} strokeWidth={1.8} />
            <Text style={[styles.emptyTitle, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
              No Staff Appointed Yet
            </Text>
            <Text style={[styles.emptySub, { color: isDark ? '#94A3B8' : '#64748B' }]}>
              {searchQuery || selectedDept !== 'All Departments'
                ? 'No staff members match your current search or department filter.'
                : 'Appoint front desk, billing, or operations staff to manage shifts and access.'}
            </Text>
            <TouchableOpacity
              style={[styles.emptyCta, { backgroundColor: isDark ? '#FFFFFF' : '#0F172A' }]}
              onPress={() => setIsAddModalOpen(true)}
              activeOpacity={0.85}
            >
              <Plus size={14} color={isDark ? '#0F172A' : '#FFFFFF'} strokeWidth={2.8} />
              <Text style={[styles.emptyCtaText, { color: isDark ? '#0F172A' : '#FFFFFF' }]}>
                Add First Staff
              </Text>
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
                  <View
                    style={[
                      styles.staffAvatar,
                      {
                        backgroundColor: isDark ? '#1E293B' : '#0F172A',
                      },
                    ]}
                  >
                    <Text style={styles.staffAvatarText}>{initials}</Text>
                  </View>

                  <View style={styles.staffIdentityText}>
                    <View style={styles.staffNameRow}>
                      <Text style={[styles.staffName, { color: isDark ? '#FFFFFF' : '#0F172A' }]} numberOfLines={1}>
                        {staff.fullName}
                      </Text>
                      <View
                        style={[
                          styles.deptPill,
                          {
                            backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
                            borderColor: isDark ? '#334155' : '#E2E8F0',
                          },
                        ]}
                      >
                        <Text style={[styles.deptPillText, { color: isDark ? '#CBD5E1' : '#334155' }]}>
                          {staff.department}
                        </Text>
                      </View>
                    </View>
                    <Text style={[styles.staffRole, { color: isDark ? '#94A3B8' : '#475569' }]} numberOfLines={1}>
                      {staff.roleLabel}
                    </Text>
                  </View>

                  <TouchableOpacity
                    onPress={() => handleDeleteStaff(staff)}
                    style={[
                      styles.deleteIconBtn,
                      {
                        backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                        borderColor: isDark ? '#334155' : '#E2E8F0',
                      },
                    ]}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Trash2 size={14} color={isDark ? '#94A3B8' : '#64748B'} strokeWidth={2.2} />
                  </TouchableOpacity>
                </View>

                {/* Metrics Strip */}
                <View
                  style={[
                    styles.staffDetailsRow,
                    {
                      backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                      borderColor: isDark ? '#334155' : '#F1F5F9',
                    },
                  ]}
                >
                  <View style={styles.staffDetailItem}>
                    <Text style={[styles.staffDetailLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>SHIFT</Text>
                    <Text style={[styles.staffDetailValue, { color: isDark ? '#F8FAFC' : '#0F172A' }]} numberOfLines={1}>
                      {staff.shift.split('(')[0].trim()}
                    </Text>
                  </View>
                  <View style={[styles.staffDetailDivider, { backgroundColor: isDark ? '#334155' : '#E2E8F0' }]} />
                  <View style={styles.staffDetailItem}>
                    <Text style={[styles.staffDetailLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>ACCESS</Text>
                    <Text style={[styles.staffDetailValue, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
                      {staff.permissionsCount} Policies
                    </Text>
                  </View>
                  <View style={[styles.staffDetailDivider, { backgroundColor: isDark ? '#334155' : '#E2E8F0' }]} />
                  <View style={styles.staffDetailItem}>
                    <Text style={[styles.staffDetailLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>SALARY</Text>
                    <Text style={[styles.staffDetailValue, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
                      {staff.monthlySalary ? `₹${staff.monthlySalary.toLocaleString('en-IN')}` : '—'}
                    </Text>
                  </View>
                </View>

                {/* Action Footer */}
                <View style={styles.staffActionFooter}>
                  <TouchableOpacity
                    style={[
                      styles.callBtn,
                      {
                        backgroundColor: isDark ? '#FFFFFF' : '#0F172A',
                      },
                    ]}
                    onPress={() => handlePhoneCall(staff.phone)}
                    activeOpacity={0.82}
                  >
                    <Phone size={13} color={isDark ? '#0F172A' : '#FFFFFF'} strokeWidth={2.4} />
                    <Text style={[styles.callBtnText, { color: isDark ? '#0F172A' : '#FFFFFF' }]}>
                      {staff.phone}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })
        )}
      </View>

      <View style={{ marginTop: 28, marginBottom: 16 }}>
        <BrandSignatureFooter isDark={isDark} />
      </View>

      {/* ── 5. Plans-Style BottomSheet Filter Modal ── */}
      {isFilterDropdownOpen && (
        <Modal
          visible={isFilterDropdownOpen}
          transparent
          animationType="none"
          onRequestClose={() => setIsFilterDropdownOpen(false)}
        >
          <View style={styles.modalRoot} pointerEvents="box-none">
            <Animated.View
              style={[
                StyleSheet.absoluteFill,
                { opacity: filterBackdropAnim, backgroundColor: 'rgba(0,0,0,0.45)' },
              ]}
            >
              <TouchableWithoutFeedback onPress={() => setIsFilterDropdownOpen(false)}>
                <View style={StyleSheet.absoluteFill} />
              </TouchableWithoutFeedback>
            </Animated.View>

            <Animated.View
              style={[
                styles.dropdownSheetContainer,
                { transform: [{ translateY: filterSheetTranslateY }] },
              ]}
            >
              <View
                style={[
                  styles.dropdownSheet,
                  {
                    backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                    borderColor: isDark ? '#334155' : '#E2E8F0',
                  },
                ]}
              >
                <View style={styles.dragHandleBar}>
                  <View style={[styles.dragHandle, { backgroundColor: isDark ? '#334155' : '#CBD5E1' }]} />
                </View>

                <View
                  style={[
                    styles.dropdownHeaderRow,
                    {
                      borderBottomColor: isDark ? '#1E293B' : '#F1F5F9',
                      borderBottomWidth: 1,
                      paddingBottom: 12,
                    },
                  ]}
                >
                  <View>
                    <Text style={[styles.dropdownKicker, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                      DEPARTMENT SORT &amp; FILTERS
                    </Text>
                    <Text style={[styles.dropdownTitle, { color: isDark ? '#FFFFFF' : '#000000' }]}>
                      Filter Staff Roster
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => setIsFilterDropdownOpen(false)}
                    style={[
                      styles.squareCloseBtn,
                      {
                        backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
                        borderColor: isDark ? '#334155' : '#E2E8F0',
                      },
                    ]}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <X size={15} color={isDark ? '#CBD5E1' : '#334155'} strokeWidth={2.4} />
                  </TouchableOpacity>
                </View>

                <View style={styles.filterOptionsList}>
                  {DEPARTMENTS_LIST.map((dept, idx) => {
                    const isSelected = selectedDept === dept.id;
                    const isLast = idx === DEPARTMENTS_LIST.length - 1;
                    return (
                      <TouchableOpacity
                        key={dept.id}
                        style={[
                          styles.filterOptionItem,
                          isSelected
                            ? {
                                backgroundColor: isDark ? '#1E293B' : '#0F172A',
                                borderColor: isDark ? '#334155' : '#0F172A',
                                borderRadius: 12,
                              }
                            : {
                                backgroundColor: 'transparent',
                                borderColor: 'transparent',
                                borderBottomWidth: isLast ? 0 : 1,
                                borderBottomColor: isDark ? '#1E293B' : '#F1F5F9',
                                borderRadius: 0,
                              },
                        ]}
                        onPress={() => {
                          setSelectedDept(dept.id);
                          setIsFilterDropdownOpen(false);
                        }}
                        activeOpacity={0.75}
                      >
                        <View style={styles.filterOptionIconWrap}>
                          <Building
                            size={17}
                            color={isSelected ? '#FFFFFF' : isDark ? '#CBD5E1' : '#0F172A'}
                            strokeWidth={2.2}
                          />
                        </View>
                        <View style={{ flex: 1, marginLeft: 10 }}>
                          <Text
                            style={[
                              styles.filterOptionLabel,
                              { color: isSelected ? '#FFFFFF' : isDark ? '#FFFFFF' : '#0F172A' },
                            ]}
                          >
                            {dept.label}
                          </Text>
                          <Text
                            style={[
                              styles.filterOptionDesc,
                              { color: isSelected ? '#CBD5E1' : isDark ? '#94A3B8' : '#64748B' },
                            ]}
                          >
                            {dept.desc}
                          </Text>
                        </View>
                        {isSelected && <Check size={16} color="#FFFFFF" strokeWidth={2.8} />}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            </Animated.View>
          </View>
        </Modal>
      )}

      {/* ── 6. Add Staff Modal ── */}
      {isAddModalOpen && (
        <Modal visible={isAddModalOpen} transparent animationType="none" onRequestClose={() => setIsAddModalOpen(false)}>
          <View style={styles.modalRoot} pointerEvents="box-none">
            <Animated.View style={[StyleSheet.absoluteFill, { opacity: addModalBackdropAnim, backgroundColor: 'rgba(0,0,0,0.45)' }]}>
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
              <View style={styles.dragHandleBar}>
                <View style={[styles.dragHandle, { backgroundColor: isDark ? '#334155' : '#CBD5E1' }]} />
              </View>

              <View style={[styles.dropdownHeaderRow, { borderBottomColor: isDark ? '#1E293B' : '#F1F5F9', borderBottomWidth: 1, paddingBottom: 12 }]}>
                <View>
                  <Text style={[styles.dropdownKicker, { color: isDark ? '#94A3B8' : '#64748B' }]}>STAFF APPOINTMENT</Text>
                  <Text style={[styles.dropdownTitle, { color: isDark ? '#FFFFFF' : '#000000' }]}>Appoint Staff Member</Text>
                </View>
                <TouchableOpacity
                  onPress={() => setIsAddModalOpen(false)}
                  style={[
                    styles.squareCloseBtn,
                    {
                      backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
                      borderColor: isDark ? '#334155' : '#E2E8F0',
                    },
                  ]}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <X size={15} color={isDark ? '#CBD5E1' : '#334155'} strokeWidth={2.4} />
                </TouchableOpacity>
              </View>

              <ScrollView showsVerticalScrollIndicator={false} nestedScrollEnabled keyboardShouldPersistTaps="handled">
                <View style={{ gap: 14, paddingBottom: 12 }}>
                  <View>
                    <Text style={[styles.inputLabel, { color: isDark ? '#94A3B8' : '#475569' }]}>FULL NAME *</Text>
                    <TextInput
                      style={[
                        styles.textInput,
                        {
                          backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                          borderColor: isDark ? '#334155' : '#E2E8F0',
                          color: isDark ? '#FFFFFF' : '#0F172A',
                        },
                      ]}
                      placeholder="Enter staff full name"
                      placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                      value={formName}
                      onChangeText={setFormName}
                    />
                  </View>

                  <View>
                    <Text style={[styles.inputLabel, { color: isDark ? '#94A3B8' : '#475569' }]}>CONTACT PHONE *</Text>
                    <TextInput
                      style={[
                        styles.textInput,
                        {
                          backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                          borderColor: isDark ? '#334155' : '#E2E8F0',
                          color: isDark ? '#FFFFFF' : '#0F172A',
                        },
                      ]}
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
                      style={[
                        styles.textInput,
                        {
                          backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                          borderColor: isDark ? '#334155' : '#E2E8F0',
                          color: isDark ? '#FFFFFF' : '#0F172A',
                        },
                      ]}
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
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 4 }}>
                      {STAFF_ROLES_CATALOG.map((role) => {
                        const isSel = formRole.id === role.id;
                        return (
                          <TouchableOpacity
                            key={role.id}
                            style={[
                              styles.roleChip,
                              {
                                backgroundColor: isSel ? (isDark ? '#FFFFFF' : '#0F172A') : isDark ? '#1E293B' : '#F1F5F9',
                                borderColor: isSel ? (isDark ? '#FFFFFF' : '#0F172A') : isDark ? '#334155' : '#E2E8F0',
                              },
                            ]}
                            onPress={() => setFormRole(role)}
                          >
                            <Text
                              style={[
                                styles.roleChipText,
                                { color: isSel ? (isDark ? '#0F172A' : '#FFFFFF') : isDark ? '#CBD5E1' : '#334155' },
                              ]}
                            >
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
                                backgroundColor: isSel ? (isDark ? '#1E293B' : '#0F172A') : isDark ? '#1E293B' : '#F8FAFC',
                                borderColor: isSel ? (isDark ? '#475569' : '#0F172A') : isDark ? '#334155' : '#E2E8F0',
                              },
                            ]}
                            onPress={() => setFormShift(shift)}
                          >
                            <Clock size={13} color={isSel ? '#FFFFFF' : '#64748B'} strokeWidth={2.2} />
                            <Text
                              style={[
                                styles.shiftText,
                                { color: isSel ? '#FFFFFF' : isDark ? '#CBD5E1' : '#334155' },
                              ]}
                            >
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
                      style={[
                        styles.textInput,
                        {
                          backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                          borderColor: isDark ? '#334155' : '#E2E8F0',
                          color: isDark ? '#FFFFFF' : '#0F172A',
                        },
                      ]}
                      placeholder="e.g. 25000"
                      placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                      keyboardType="numeric"
                      value={formSalary}
                      onChangeText={setFormSalary}
                    />
                  </View>

                  <TouchableOpacity
                    style={[styles.submitStaffBtn, { backgroundColor: isDark ? '#FFFFFF' : '#0F172A' }]}
                    onPress={handleCreateStaff}
                    activeOpacity={0.85}
                  >
                    <Plus size={15} color={isDark ? '#0F172A' : '#FFFFFF'} strokeWidth={2.8} />
                    <Text style={[styles.submitStaffBtnText, { color: isDark ? '#0F172A' : '#FFFFFF' }]}>
                      Onboard Staff Member
                    </Text>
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
    gap: 10,
  },
  iconLeadCircle: {
    width: 38,
    height: 38,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topOverline: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.9,
  },
  topMainHeading: {
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  addStaffBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    height: 38,
    borderRadius: 10,
  },
  addStaffBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  kpiRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 10,
    marginBottom: 14,
  },
  kpiCard: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
  },
  kpiTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  kpiLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  kpiValue: {
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  kpiSubtext: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  searchFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    gap: 10,
    marginBottom: 14,
  },
  searchBox: {
    flex: 1,
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    paddingVertical: 0,
  },
  filterTriggerBtn: {
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    justifyContent: 'center',
  },
  filterTriggerInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  filterTriggerText: {
    fontSize: 12.5,
  },
  cardListContainer: {
    paddingHorizontal: 16,
    gap: 12,
  },
  emptyBox: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 28,
    alignItems: 'center',
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '900',
    marginTop: 12,
  },
  emptySub: {
    fontSize: 12.5,
    fontWeight: '500',
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 18,
  },
  emptyCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 16,
    paddingHorizontal: 16,
    height: 40,
    borderRadius: 10,
  },
  emptyCtaText: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  staffCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  staffCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  staffAvatar: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  staffAvatarText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
  },
  staffIdentityText: {
    flex: 1,
  },
  staffNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  staffName: {
    fontSize: 15.5,
    fontWeight: '900',
    letterSpacing: -0.2,
    flexShrink: 1,
  },
  deptPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
  },
  deptPillText: {
    fontSize: 10,
    fontWeight: '800',
  },
  staffRole: {
    fontSize: 12.5,
    fontWeight: '700',
    marginTop: 2,
  },
  deleteIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  staffDetailsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 11,
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 10,
  },
  staffDetailItem: {
    flex: 1,
    alignItems: 'center',
  },
  staffDetailDivider: {
    width: 1,
    height: 24,
  },
  staffDetailLabel: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  staffDetailValue: {
    fontSize: 12,
    fontWeight: '800',
    marginTop: 2,
  },
  staffActionFooter: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  callBtn: {
    flex: 1,
    height: 38,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  callBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  modalRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  dropdownSheetContainer: {
    justifyContent: 'flex-end',
  },
  dropdownSheet: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 36,
  },
  sheetContainer: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 28,
  },
  dragHandleBar: {
    alignItems: 'center',
    marginTop: 6,
    marginBottom: 8,
  },
  dragHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
  },
  dropdownHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
    marginBottom: 14,
  },
  dropdownKicker: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
  },
  dropdownTitle: {
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: -0.3,
    marginTop: 2,
  },
  squareCloseBtn: {
    width: 30,
    height: 30,
    borderRadius: 5,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterOptionsList: {
    gap: 6,
  },
  filterOptionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  filterOptionIconWrap: {
    width: 30,
    height: 30,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterOptionLabel: {
    fontSize: 13,
    fontWeight: '800',
  },
  filterOptionDesc: {
    fontSize: 10.5,
    fontWeight: '500',
    marginTop: 1,
  },
  inputLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.7,
    marginBottom: 6,
  },
  textInput: {
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 13.5,
    fontWeight: '600',
  },
  roleChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 9,
    borderWidth: 1,
    marginRight: 8,
  },
  roleChipText: {
    fontSize: 12,
    fontWeight: '800',
  },
  shiftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  shiftText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  submitStaffBtn: {
    height: 46,
    borderRadius: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    marginTop: 6,
  },
  submitStaffBtnText: {
    fontSize: 13.5,
    fontWeight: '800',
  },
});
