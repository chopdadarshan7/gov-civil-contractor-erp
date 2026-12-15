import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  Platform,
  SafeAreaView,
  ScrollView,
  StatusBar as RNStatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { formatINR, getMobileToken, mobileApi, setMobileToken } from './src/api';

type Tab = 'home' | 'sites' | 'tenders' | 'attendance' | 'profile';

interface User {
  id: string;
  fullName: string;
  email: string;
  role: string;
}

interface SiteSummary {
  id: string;
  work_order_number: string;
  name: string;
  site_location: string;
  client_department?: string;
  project_manager_name?: string | null;
  assigned_staff_names?: string;
  site_employee_names?: string;
  contract_amount: string;
  physical_progress: string;
  financial_progress: string;
  status: string;
  completion_deadline?: string;
  checklist_health: 'GREEN' | 'RED';
  completed_required_count: number;
  required_checklist_count: number;
}

interface DashboardData {
  kpis: {
    totalTenders: number;
    activeProjects: number;
    delayedProjects: number;
    totalContractValue: number;
    avgPhysicalProgress: number;
    avgFinancialProgress: number;
    pendingEmdCount: number;
    incompleteChecklistProjects: number;
    presentToday: number;
    totalEmployees: number;
  };
  siteStatuses: SiteSummary[];
}

interface ProjectDetail {
  project: {
    id: string;
    work_order_number: string;
    name: string;
    site_location: string;
    client_department: string;
    contract_amount: string;
    physical_progress: string;
    financial_progress: string;
    status: string;
    checklist_health: 'GREEN' | 'RED';
  };
  checklists: Array<{
    id: string;
    title: string;
    is_required: boolean;
    status: 'PENDING' | 'COMPLETED';
  }>;
  dailyUpdates: Array<{
    id: string;
    update_date: string;
    work_summary: string;
    completed_work: string;
    workers_on_site: number;
  }>;
  bills: Array<{
    id: string;
    bill_number: string;
    amount: string;
    status: string;
  }>;
}

interface Tender {
  id: string;
  tender_number: string;
  title: string;
  department: string;
  location: string;
  quotation_amount: string;
  emd_amount: string;
  emd_status: string;
  status: string;
}

interface Employee {
  id: string;
  employee_code: string;
  full_name: string;
  designation: string;
  assigned_project_id: string | null;
  work_order_number: string | null;
}

interface AttendanceRecord {
  employee_id: string;
  status: string;
}

const DEMO_ROLES = [
  { label: 'Super Admin', email: 'owner@civilerp.gov.in' },
  { label: 'Tender Mgr', email: 'tender@civilerp.gov.in' },
  { label: 'Accountant', email: 'accounts@civilerp.gov.in' },
  { label: 'Project Mgr', email: 'pm.west@civilerp.gov.in' },
  { label: 'Site Staff', email: 'site.pune@civilerp.gov.in' },
];

function StripedProgressBar({ percent }: { percent: number }) {
  const clamped = Math.max(0, Math.min(100, percent));
  return (
    <View style={styles.progressTrackWrap}>
      <View style={styles.progressTrack}>
        {/* Diagonal stripe pattern */}
        <View style={styles.stripeLayer}>
          {Array.from({ length: 28 }).map((_, i) => (
            <View key={i} style={styles.stripeBarLight} />
          ))}
        </View>
        {/* Filled orange progress with stripes */}
        <View style={[styles.progressFill, { width: `${clamped}%` }]}>
          <View style={styles.stripeLayer}>
            {Array.from({ length: 28 }).map((_, i) => (
              <View key={i} style={styles.stripeBarDark} />
            ))}
          </View>
        </View>
      </View>
      {/* Orange marker pin */}
      <View style={[styles.pinWrap, { left: `${Math.max(4, Math.min(94, clamped))}%` }]}>
        <View style={styles.pinDot} />
        <View style={styles.pinStem} />
      </View>
    </View>
  );
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [booting, setBooting] = useState(true);
  const [tab, setTab] = useState<Tab>('home');

  const [email, setEmail] = useState('owner@civilerp.gov.in');
  const [password, setPassword] = useState('Password@123');
  const [loginBusy, setLoginBusy] = useState(false);

  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [tenders, setTenders] = useState<Tender[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [attendanceMap, setAttendanceMap] = useState<Record<string, string>>({});

  // Inner view & navigation history states
  const [tabHistory, setTabHistory] = useState<Tab[]>([]);
  const [projectDetail, setProjectDetail] = useState<ProjectDetail | null>(null);
  const [projectTab, setProjectTab] = useState<'checklist' | 'updates' | 'bills'>('checklist');
  const [selectedTender, setSelectedTender] = useState<Tender | null>(null);
  const [dailySummary, setDailySummary] = useState('');
  const [dailyCompleted, setDailyCompleted] = useState('');
  const [siteSearch, setSiteSearch] = useState('');
  const [empSearch, setEmpSearch] = useState('');

  function navigateTab(nextTab: Tab) {
    if (nextTab === tab) return;
    setTabHistory((prev) => [...prev, tab]);
    setTab(nextTab);
  }

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (projectDetail) {
        setProjectDetail(null);
        return true;
      }
      if (selectedTender) {
        setSelectedTender(null);
        return true;
      }
      if (tabHistory.length > 0) {
        const prev = tabHistory[tabHistory.length - 1];
        setTabHistory((h) => h.slice(0, -1));
        setTab(prev);
        return true;
      }
      if (tab !== 'home') {
        setTab('home');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [projectDetail, selectedTender, tabHistory, tab]);

  useEffect(() => {
    (async () => {
      try {
        const token = await getMobileToken();
        if (token) {
          const me = await mobileApi<User>('/auth/me');
          setUser(me);
        }
      } catch {
        await setMobileToken(null);
      } finally {
        setBooting(false);
      }
    })();
  }, []);

  useEffect(() => {
    if (!user) return;
    loadData();
  }, [user]);

  async function loadData() {
    try {
      const today = new Date().toISOString().slice(0, 10);
      const [dash, emps, att] = await Promise.all([
        mobileApi<DashboardData>('/dashboard'),
        mobileApi<Employee[]>('/attendance/employees'),
        mobileApi<AttendanceRecord[]>(`/attendance?date=${today}`),
      ]);
      setDashboard(dash);
      setEmployees(emps);
      const map: Record<string, string> = {};
      att.forEach((a) => {
        map[a.employee_id] = a.status;
      });
      setAttendanceMap(map);

      if (['SUPER_ADMIN', 'TENDER_MANAGER', 'ACCOUNTANT'].includes(user?.role || '')) {
        const tnds = await mobileApi<Tender[]>('/tenders');
        setTenders(tnds);
      }
    } catch (err) {
      Alert.alert('Sync Error', (err as Error).message);
    }
  }

  async function openProject(projectId: string) {
    try {
      const detail = await mobileApi<ProjectDetail>(`/projects/${projectId}`);
      setProjectDetail(detail);
      setProjectTab('checklist');
    } catch (err) {
      Alert.alert('Error', (err as Error).message);
    }
  }

  async function toggleChecklistItem(itemId: string, current: 'PENDING' | 'COMPLETED') {
    if (!projectDetail) return;
    const next = current === 'COMPLETED' ? 'PENDING' : 'COMPLETED';
    try {
      await mobileApi(`/projects/${projectDetail.project.id}/checklists/${itemId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: next }),
      });
      await openProject(projectDetail.project.id);
      loadData();
    } catch (err) {
      Alert.alert('Error', (err as Error).message);
    }
  }

  async function submitSiteUpdate() {
    if (!projectDetail || !dailySummary.trim() || !dailyCompleted.trim()) {
      Alert.alert('Missing Fields', 'Enter work summary and completed work.');
      return;
    }
    try {
      await mobileApi(`/projects/${projectDetail.project.id}/daily-updates`, {
        method: 'POST',
        body: JSON.stringify({
          workSummary: dailySummary.trim(),
          completedWork: dailyCompleted.trim(),
          workersOnSite: 22,
        }),
      });
      setDailySummary('');
      setDailyCompleted('');
      await openProject(projectDetail.project.id);
      loadData();
      Alert.alert('Saved', 'Daily site update recorded.');
    } catch (err) {
      Alert.alert('Error', (err as Error).message);
    }
  }

  async function updateTenderEmd(tenderId: string, emdStatus: string) {
    try {
      const updated = await mobileApi<Tender>(`/tenders/${tenderId}`, {
        method: 'PATCH',
        body: JSON.stringify({ emdStatus }),
      });
      setSelectedTender(updated);
      loadData();
      Alert.alert('Updated', `EMD status set to ${emdStatus}`);
    } catch (err) {
      Alert.alert('Error', (err as Error).message);
    }
  }

  async function handleLogin(customEmail?: string) {
    setLoginBusy(true);
    try {
      const res = await mobileApi<{ token: string; user: User }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: customEmail || email, password }),
      });
      await setMobileToken(res.token);
      setUser(res.user);
    } catch (err) {
      Alert.alert('Login Failed', (err as Error).message);
    } finally {
      setLoginBusy(false);
    }
  }

  async function markAttendance(emp: Employee, status: 'PRESENT' | 'HALF_DAY' | 'ABSENT' | 'LEAVE') {
    if (!emp.assigned_project_id) {
      Alert.alert('Unassigned', 'Assign a project to this employee first.');
      return;
    }
    try {
      await mobileApi('/attendance', {
        method: 'POST',
        body: JSON.stringify({
          employeeId: emp.id,
          projectId: emp.assigned_project_id,
          status,
        }),
      });
      setAttendanceMap((prev) => ({ ...prev, [emp.id]: status }));
    } catch (err) {
      Alert.alert('Error', (err as Error).message);
    }
  }

  async function logout() {
    await setMobileToken(null);
    setUser(null);
    setDashboard(null);
    setProjectDetail(null);
    setSelectedTender(null);
  }

  if (booting) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#F97316" />
      </View>
    );
  }

  if (!user) {
    return (
      <SafeAreaView style={styles.loginContainer}>
        <StatusBar style="dark" />
        <ScrollView contentContainerStyle={styles.loginScroll} keyboardShouldPersistTaps="handled">
          <View style={styles.loginBrandRow}>
            <View style={styles.brandIconBox}>
              <Ionicons name="construct" size={24} color="#F97316" />
            </View>
            <View>
              <Text style={styles.brandTitle}>Civil ERP</Text>
              <Text style={styles.brandSub}>Government Infrastructure Suite</Text>
            </View>
          </View>

          <View style={styles.loginCard}>
            <Text style={styles.loginHeading}>Sign in</Text>
            <Text style={styles.loginSub}>Select your role to continue</Text>

            <View style={styles.roleWrap}>
              {DEMO_ROLES.map((r) => {
                const active = email === r.email;
                return (
                  <TouchableOpacity
                    key={r.email}
                    style={[styles.rolePill, active && styles.rolePillActive]}
                    onPress={() => setEmail(r.email)}
                  >
                    <Text style={[styles.rolePillText, active && styles.rolePillTextActive]}>
                      {r.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.label}>Email</Text>
            <TextInput style={styles.input} value={email} onChangeText={setEmail} autoCapitalize="none" />
            <Text style={styles.label}>Password</Text>
            <TextInput style={styles.input} value={password} onChangeText={setPassword} secureTextEntry />

            <TouchableOpacity style={styles.primaryBtn} onPress={() => handleLogin()} disabled={loginBusy}>
              <Text style={styles.primaryBtnText}>{loginBusy ? 'Signing in...' : 'Sign In'}</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // Inner View: Project Detail
  if (projectDetail) {
    const p = projectDetail.project;
    const isGreen = p.checklist_health === 'GREEN';
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar style="dark" />
        <View style={styles.cleanHeader}>
          <TouchableOpacity style={styles.iconActionBtn} onPress={() => setProjectDetail(null)}>
            <Ionicons name="arrow-back" size={20} color="#0A0A0A" />
          </TouchableOpacity>
          <View style={{ flex: 1, marginHorizontal: 12 }}>
            <Text style={styles.headerTitle} numberOfLines={1}>{p.work_order_number}</Text>
            <Text style={styles.headerSub} numberOfLines={1}>{p.site_location} · {p.status}</Text>
          </View>
          <View style={[styles.badge, isGreen ? styles.badgeGreen : styles.badgeRed]}>
            <Text style={[styles.badgeText, isGreen ? styles.textGreen : styles.textRed]}>
              {p.checklist_health}
            </Text>
          </View>
        </View>

        <View style={styles.innerTabRow}>
          {(['checklist', 'updates', 'bills'] as const).map((t) => (
            <TouchableOpacity
              key={t}
              style={[styles.innerTabBtn, projectTab === t && styles.innerTabBtnActive]}
              onPress={() => setProjectTab(t)}
            >
              <Text style={[styles.innerTabText, projectTab === t && styles.innerTabTextActive]}>
                {t === 'checklist' ? 'Checklist' : t === 'updates' ? 'Daily Work' : 'Bills'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <ScrollView style={styles.body} contentContainerStyle={{ paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
          <View style={styles.heroCard}>
            <Text style={styles.heroSmallLabel}>{p.client_department}</Text>
            <Text style={styles.heroTitle}>{p.name}</Text>
            <Text style={styles.heroBigPct}>{p.physical_progress}%</Text>
            <View style={styles.heroMetaRow}>
              <View>
                <Text style={styles.metaLbl}>Contract</Text>
                <Text style={styles.metaVal}>{formatINR(p.contract_amount)}</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={styles.metaLbl}>Financial</Text>
                <Text style={styles.metaVal}>{p.financial_progress}% billed</Text>
              </View>
            </View>
            <StripedProgressBar percent={Number(p.physical_progress || 0)} />
          </View>

          {projectTab === 'checklist' && (
            <View style={{ gap: 8, marginTop: 12 }}>
              {projectDetail.checklists.map((c) => {
                const done = c.status === 'COMPLETED';
                return (
                  <TouchableOpacity
                    key={c.id}
                    style={styles.card}
                    onPress={() => toggleChecklistItem(c.id, c.status)}
                  >
                    <View style={styles.cardRow}>
                      <Text style={[styles.cardTitle, { flex: 1, paddingRight: 8 }]}>{c.title}</Text>
                      <View style={[styles.badge, done ? styles.badgeGreen : styles.badgeRed]}>
                        <Text style={[styles.badgeText, done ? styles.textGreen : styles.textRed]}>
                          {done ? 'GREEN' : 'PENDING'}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.cardMeta}>Tap to toggle · {c.is_required ? 'Required' : 'Optional'}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          {projectTab === 'updates' && (
            <View style={{ gap: 10, marginTop: 12 }}>
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Log Daily Site Update</Text>
                <TextInput
                  style={[styles.input, { marginTop: 10 }]}
                  placeholder="Today's work summary..."
                  value={dailySummary}
                  onChangeText={setDailySummary}
                />
                <TextInput
                  style={styles.input}
                  placeholder="Completed work..."
                  value={dailyCompleted}
                  onChangeText={setDailyCompleted}
                />
                <TouchableOpacity style={styles.primaryBtn} onPress={submitSiteUpdate}>
                  <Text style={styles.primaryBtnText}>Save Daily Update</Text>
                </TouchableOpacity>
              </View>
              {projectDetail.dailyUpdates.map((u) => (
                <View key={u.id} style={styles.card}>
                  <Text style={styles.woText}>{u.update_date.slice(0, 10)} · {u.workers_on_site} workers</Text>
                  <Text style={styles.cardTitle}>{u.work_summary}</Text>
                  <Text style={styles.cardMeta}>Completed: {u.completed_work}</Text>
                </View>
              ))}
            </View>
          )}

          {projectTab === 'bills' && (
            <View style={{ gap: 8, marginTop: 12 }}>
              {projectDetail.bills.map((b) => (
                <View key={b.id} style={styles.card}>
                  <View style={styles.cardRow}>
                    <Text style={styles.cardTitle}>{b.bill_number}</Text>
                    <Text style={styles.woText}>{b.status}</Text>
                  </View>
                  <Text style={styles.cardMeta}>Amount: {formatINR(b.amount)}</Text>
                </View>
              ))}
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    );
  }

  // Inner View: Tender Detail
  if (selectedTender) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar style="dark" />
        <View style={styles.cleanHeader}>
          <TouchableOpacity style={styles.iconActionBtn} onPress={() => setSelectedTender(null)}>
            <Ionicons name="arrow-back" size={20} color="#0A0A0A" />
          </TouchableOpacity>
          <View style={{ flex: 1, marginHorizontal: 12 }}>
            <Text style={styles.headerTitle}>{selectedTender.tender_number}</Text>
            <Text style={styles.headerSub}>{selectedTender.status}</Text>
          </View>
        </View>
        <ScrollView style={styles.body} contentContainerStyle={{ gap: 12, paddingBottom: 24 }}>
          <View style={styles.darkHero}>
            <Text style={styles.heroLabel}>{selectedTender.department}</Text>
            <Text style={[styles.cardTitle, { color: '#FFFFFF', marginTop: 4 }]}>{selectedTender.title}</Text>
            <Text style={styles.heroSub}>
              Quote {formatINR(selectedTender.quotation_amount)} · EMD {formatINR(selectedTender.emd_amount)}
            </Text>
          </View>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>EMD Status: {selectedTender.emd_status}</Text>
            <Text style={styles.cardMeta}>Tap to update EMD payment or refund status:</Text>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
              {(['PAID', 'REFUND_REQUESTED', 'REFUNDED'] as const).map((st) => {
                const active = selectedTender.emd_status === st;
                return (
                  <TouchableOpacity
                    key={st}
                    style={[styles.segBtn, active && styles.segBtnActive]}
                    onPress={() => updateTenderEmd(selectedTender.id, st)}
                  >
                    <Text style={[styles.segBtnText, active && styles.segBtnTextActive]}>
                      {st.replace('_', ' ')}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  const featuredSite = dashboard?.siteStatuses?.[0];

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" />

      {/* Reference-style Clean Header */}
      <View style={styles.cleanHeader}>
        <View style={styles.headerBrandLeft}>
          <View style={styles.brandIconBox}>
            <Ionicons name="construct" size={20} color="#F97316" />
          </View>
          <Text style={styles.brandHeaderText}>Civil ERP</Text>
        </View>
        <View style={styles.headerRight}>
          <TouchableOpacity onPress={loadData} style={styles.iconActionBtn}>
            <Ionicons name="notifications-outline" size={20} color="#0A0A0A" />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => navigateTab('profile')} style={styles.avatarBtn}>
            <Text style={styles.avatarText}>{user.fullName.slice(0, 2).toUpperCase()}</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView style={styles.body} contentContainerStyle={{ paddingBottom: 16 }} keyboardShouldPersistTaps="handled">
        {tab === 'home' && dashboard && (
          <View style={styles.section}>
            {/* Reference-style Hero Progress Card */}
            <View style={styles.heroCard}>
              <View style={styles.heroTopRow}>
                <Text style={styles.heroTitle}>Construction{'\n'}Progress</Text>
                <TouchableOpacity style={styles.iconActionBtn} onPress={() => navigateTab('sites')}>
                  <Ionicons name="calendar-outline" size={18} color="#0A0A0A" />
                </TouchableOpacity>
              </View>

              <Text style={styles.heroBigPct}>{dashboard.kpis.avgPhysicalProgress.toFixed(2)}%</Text>

              <View style={styles.heroMetaRow}>
                <View>
                  <Text style={styles.metaLbl}>Contract Value</Text>
                  <Text style={styles.metaVal}>{formatINR(dashboard.kpis.totalContractValue)}</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.metaLbl}>Active / Delayed</Text>
                  <Text style={styles.metaVal}>
                    {dashboard.kpis.activeProjects}{' '}
                    <Text style={{ color: '#737373', fontWeight: '500' }}>
                      ({dashboard.kpis.delayedProjects} delay)
                    </Text>
                  </Text>
                </View>
              </View>

              <StripedProgressBar percent={dashboard.kpis.avgPhysicalProgress} />
            </View>

            {/* Quick Summary Strip */}
            <View style={styles.kpiRow}>
              <TouchableOpacity style={styles.kpiCard} onPress={() => navigateTab('tenders')}>
                <Text style={styles.kpiNum}>{dashboard.kpis.totalTenders}</Text>
                <Text style={styles.kpiLbl}>Tenders</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.kpiCard} onPress={() => navigateTab('sites')}>
                <Text style={styles.kpiNum}>{dashboard.kpis.activeProjects}</Text>
                <Text style={styles.kpiLbl}>Active Sites</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.kpiCard} onPress={() => navigateTab('sites')}>
                <Text style={[styles.kpiNum, { color: '#F97316' }]}>
                  {dashboard.kpis.incompleteChecklistProjects}
                </Text>
                <Text style={styles.kpiLbl}>RED Sites</Text>
              </TouchableOpacity>
            </View>

            {/* Featured Building / Site Plan Card */}
            {featuredSite && (
              <TouchableOpacity style={styles.planCard} onPress={() => openProject(featuredSite.id)}>
                <View style={styles.planHeaderRow}>
                  <View style={styles.planTitleRow}>
                    <View style={styles.iconActionBtn}>
                      <Ionicons name="business-outline" size={18} color="#0A0A0A" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.cardTitle} numberOfLines={1}>{featuredSite.name}</Text>
                      <Text style={styles.cardMeta}>
                        {featuredSite.work_order_number} · {featuredSite.site_location}
                      </Text>
                    </View>
                  </View>
                  <View
                    style={[
                      styles.badge,
                      featuredSite.checklist_health === 'GREEN' ? styles.badgeGreen : styles.badgeRed,
                    ]}
                  >
                    <Text
                      style={[
                        styles.badgeText,
                        featuredSite.checklist_health === 'GREEN' ? styles.textGreen : styles.textRed,
                      ]}
                    >
                      {featuredSite.checklist_health}
                    </Text>
                  </View>
                </View>

                <View style={styles.planMetaFooter}>
                  <Text style={styles.cardMeta}>
                    Phys {featuredSite.physical_progress}% · Fin {featuredSite.financial_progress}%
                  </Text>
                  <Text style={styles.openLink}>Open Site →</Text>
                </View>
              </TouchableOpacity>
            )}
          </View>
        )}

        {tab === 'sites' && dashboard && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>All Construction Sites</Text>
            <TextInput
              style={styles.input}
              placeholder="Search project, WO, client, site, or person..."
              value={siteSearch}
              onChangeText={setSiteSearch}
            />
            {dashboard.siteStatuses
              .filter((s) => {
                const q = siteSearch.trim().toLowerCase();
                if (!q) return true;
                return [
                  s.work_order_number,
                  s.name,
                  s.site_location,
                  s.client_department || '',
                  s.project_manager_name || '',
                  s.assigned_staff_names || '',
                  s.site_employee_names || '',
                ]
                  .join(' ')
                  .toLowerCase()
                  .includes(q);
              })
              .map((s) => (
                <View key={s.id} style={styles.card}>
                  <View style={styles.cardRow}>
                    <Text style={styles.woText}>{s.work_order_number} · {s.site_location}</Text>
                    <View
                      style={[
                        styles.badge,
                        s.checklist_health === 'GREEN' ? styles.badgeGreen : styles.badgeRed,
                      ]}
                    >
                      <Text
                        style={[
                          styles.badgeText,
                          s.checklist_health === 'GREEN' ? styles.textGreen : styles.textRed,
                        ]}
                      >
                        {s.checklist_health}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.cardTitle}>{s.name}</Text>
                  <Text style={styles.cardMeta}>
                    Physical {s.physical_progress}% · Contract {formatINR(s.contract_amount)}
                  </Text>
                  <TouchableOpacity style={[styles.primaryBtn, { marginTop: 10 }]} onPress={() => openProject(s.id)}>
                    <Text style={styles.primaryBtnText}>Open Site &amp; Checklist</Text>
                  </TouchableOpacity>
                </View>
              ))}
          </View>
        )}

        {tab === 'tenders' && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Government Tenders</Text>
            {tenders.length === 0 ? (
              <View style={styles.card}>
                <Text style={styles.cardMeta}>Tenders are visible to Super Admin, Tender Manager, and Accountant.</Text>
              </View>
            ) : (
              tenders.map((t) => (
                <TouchableOpacity key={t.id} style={styles.card} onPress={() => setSelectedTender(t)}>
                  <View style={styles.cardRow}>
                    <Text style={styles.woText}>{t.tender_number}</Text>
                    <Text style={styles.cardMeta}>{t.status} · EMD {t.emd_status}</Text>
                  </View>
                  <Text style={styles.cardTitle}>{t.title}</Text>
                  <View style={styles.cardFooterRow}>
                    <Text style={styles.cardMeta}>{t.department} · {formatINR(t.quotation_amount)}</Text>
                    <Text style={styles.openLink}>Manage →</Text>
                  </View>
                </TouchableOpacity>
              ))
            )}
          </View>
        )}

        {tab === 'attendance' && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Daily Site Attendance</Text>
            <TextInput
              style={styles.input}
              placeholder="Search person, code, designation, or project..."
              value={empSearch}
              onChangeText={setEmpSearch}
            />
            {employees
              .filter((e) => {
                const q = empSearch.trim().toLowerCase();
                if (!q) return true;
                return [e.full_name, e.employee_code, e.designation, e.work_order_number || '']
                  .join(' ')
                  .toLowerCase()
                  .includes(q);
              })
              .map((e) => {
                const currentStatus = attendanceMap[e.id];
                return (
                  <View key={e.id} style={styles.card}>
                    <View style={styles.cardRow}>
                      <Text style={styles.cardTitle}>{e.full_name}</Text>
                      <Text style={styles.woText}>{e.employee_code}</Text>
                    </View>
                    <Text style={styles.cardMeta}>
                      {e.designation} · {e.work_order_number || 'Unassigned'}
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 6, marginTop: 10 }}>
                      {(['PRESENT', 'HALF_DAY', 'ABSENT', 'LEAVE'] as const).map((st) => {
                        const active = currentStatus === st;
                        return (
                          <TouchableOpacity
                            key={st}
                            style={[styles.segBtn, active && styles.segBtnActive]}
                            onPress={() => markAttendance(e, st)}
                          >
                            <Text style={[styles.segBtnText, active && styles.segBtnTextActive]}>
                              {st === 'HALF_DAY' ? 'Half' : st.charAt(0) + st.slice(1).toLowerCase()}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                );
              })}
          </View>
        )}

        {tab === 'profile' && (
          <View style={styles.section}>
            <View style={styles.darkHero}>
              <Text style={styles.heroLabel}>{user.role.replace(/_/g, ' ')}</Text>
              <Text style={[styles.heroValue, { fontSize: 22 }]}>{user.fullName}</Text>
              <Text style={styles.heroSub}>{user.email}</Text>
            </View>
            <TouchableOpacity style={styles.darkBtn} onPress={logout}>
              <Text style={styles.primaryBtnText}>Sign Out</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      {/* Reference-style Frosted White Floating Pill Dock */}
      <View style={styles.dockWrap}>
        <View style={styles.dock}>
          {(
            [
              { key: 'home', icon: 'home', iconOutline: 'home-outline' },
              { key: 'sites', icon: 'layers', iconOutline: 'layers-outline' },
              { key: 'tenders', icon: 'document-text', iconOutline: 'document-text-outline' },
              { key: 'attendance', icon: 'people', iconOutline: 'people-outline' },
              { key: 'profile', icon: 'person', iconOutline: 'person-outline' },
            ] as const
          ).map((item) => {
            const active = tab === item.key;
            return (
              <TouchableOpacity
                key={item.key}
                onPress={() => navigateTab(item.key)}
                style={[styles.dockBtn, active && styles.dockBtnActive]}
              >
                <Ionicons
                  name={active ? item.icon : item.iconOutline}
                  size={22}
                  color={active ? '#FFFFFF' : '#0A0A0A'}
                />
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    </SafeAreaView>
  );
}

const TOP_PAD = Platform.OS === 'android' ? RNStatusBar.currentHeight || 24 : 0;

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#FAF7F4' },
  loginContainer: { flex: 1, backgroundColor: '#FAF7F4', paddingTop: TOP_PAD },
  loginScroll: { padding: 20, justifyContent: 'center', flexGrow: 1 },
  loginBrandRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 20 },
  brandIconBox: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: '#FFF0E5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  brandTitle: { fontSize: 22, fontWeight: '900', color: '#0A0A0A' },
  brandSub: { fontSize: 12, color: '#737373', fontWeight: '600' },
  loginCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: '#EDEDED',
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  loginHeading: { fontSize: 24, fontWeight: '900', color: '#0A0A0A' },
  loginSub: { fontSize: 12, color: '#737373', marginTop: 2, marginBottom: 12 },
  label: { fontSize: 12, fontWeight: '700', color: '#0A0A0A', marginBottom: 6, marginTop: 8 },
  roleWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 6 },
  rolePill: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, borderWidth: 1, borderColor: '#E5E5E5', backgroundColor: '#FAFAFA' },
  rolePillActive: { backgroundColor: '#F97316', borderColor: '#F97316' },
  rolePillText: { fontSize: 12, fontWeight: '700', color: '#0A0A0A' },
  rolePillTextActive: { color: '#FFFFFF' },
  input: { height: 46, borderWidth: 1, borderColor: '#E5E5E5', borderRadius: 14, paddingHorizontal: 14, fontSize: 14, marginBottom: 10, backgroundColor: '#FFFFFF', color: '#0A0A0A' },
  primaryBtn: { height: 46, backgroundColor: '#F97316', borderRadius: 14, justifyContent: 'center', alignItems: 'center', marginTop: 6 },
  darkBtn: { height: 46, backgroundColor: '#0A0A0A', borderRadius: 14, justifyContent: 'center', alignItems: 'center', marginTop: 6 },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 14 },

  container: { flex: 1, backgroundColor: '#FAF7F4', paddingTop: TOP_PAD },
  cleanHeader: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerBrandLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brandHeaderText: { fontSize: 20, fontWeight: '800', color: '#0A0A0A' },
  headerTitle: { fontSize: 17, fontWeight: '800', color: '#0A0A0A' },
  headerSub: { fontSize: 12, color: '#737373', fontWeight: '600' },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconActionBtn: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EDEDED',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#0A0A0A',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: { color: '#F97316', fontWeight: '800', fontSize: 13 },

  body: { flex: 1, paddingHorizontal: 16 },
  section: { gap: 12 },

  heroCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 18,
    borderWidth: 1,
    borderColor: '#EFEFEF',
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  heroTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  heroTitle: { fontSize: 16, fontWeight: '700', color: '#0A0A0A', lineHeight: 22 },
  heroBigPct: { fontSize: 40, fontWeight: '900', color: '#0A0A0A', marginTop: 10, letterSpacing: -0.5 },
  heroSmallLabel: { fontSize: 11, fontWeight: '700', color: '#F97316' },
  heroMetaRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 14, marginBottom: 10 },
  metaLbl: { fontSize: 12, color: '#737373', fontWeight: '500' },
  metaVal: { fontSize: 15, color: '#0A0A0A', fontWeight: '800', marginTop: 2 },

  progressTrackWrap: { position: 'relative', paddingTop: 14 },
  progressTrack: {
    height: 36,
    borderRadius: 12,
    backgroundColor: '#FFF7ED',
    overflow: 'hidden',
    position: 'relative',
  },
  progressFill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: '#F97316',
    overflow: 'hidden',
  },
  stripeLayer: {
    flexDirection: 'row',
    gap: 6,
    position: 'absolute',
    top: -10,
    bottom: -10,
    left: -10,
    right: -10,
  },
  stripeBarLight: {
    width: 4,
    height: 60,
    backgroundColor: 'rgba(249, 115, 22, 0.25)',
    transform: [{ rotate: '35deg' }],
  },
  stripeBarDark: {
    width: 4,
    height: 60,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    transform: [{ rotate: '35deg' }],
  },
  pinWrap: { position: 'absolute', top: 0, alignItems: 'center', marginLeft: -4 },
  pinDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#F97316' },
  pinStem: { width: 2, height: 42, backgroundColor: '#F97316' },

  planCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 16,
    borderWidth: 1,
    borderColor: '#EFEFEF',
  },
  planHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  planTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  planMetaFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F5F5F5',
  },

  innerTabRow: { flexDirection: 'row', backgroundColor: '#FFFFFF', paddingHorizontal: 16, paddingVertical: 8, gap: 8 },
  innerTabBtn: { flex: 1, height: 38, borderRadius: 12, backgroundColor: '#F5F5F5', justifyContent: 'center', alignItems: 'center' },
  innerTabBtnActive: { backgroundColor: '#0A0A0A' },
  innerTabText: { fontSize: 12, fontWeight: '700', color: '#0A0A0A' },
  innerTabTextActive: { color: '#FFFFFF' },

  darkHero: { backgroundColor: '#0A0A0A', borderRadius: 20, padding: 18, borderBottomWidth: 3, borderBottomColor: '#F97316' },
  heroLabel: { color: '#FB923C', fontSize: 11, fontWeight: '700' },
  heroValue: { color: '#FFFFFF', fontSize: 26, fontWeight: '800', marginTop: 4 },
  heroSub: { color: '#E5E5E5', fontSize: 12, fontWeight: '600', marginTop: 6 },
  kpiRow: { flexDirection: 'row', gap: 10 },
  kpiCard: { flex: 1, backgroundColor: '#FFFFFF', borderRadius: 18, padding: 14, borderWidth: 1, borderColor: '#EDEDED', alignItems: 'center' },
  kpiNum: { fontSize: 22, fontWeight: '900', color: '#0A0A0A' },
  kpiLbl: { fontSize: 11, color: '#737373', marginTop: 2, fontWeight: '700' },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: '#0A0A0A', marginTop: 4 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 15, borderWidth: 1, borderColor: '#EDEDED' },
  cardRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  cardFooterRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 },
  woText: { fontSize: 12, fontWeight: '800', color: '#EA580C' },
  cardTitle: { fontSize: 14, fontWeight: '700', color: '#0A0A0A' },
  cardMeta: { fontSize: 12, color: '#737373', marginTop: 2 },
  openLink: { fontSize: 12, fontWeight: '800', color: '#F97316' },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  badgeGreen: { backgroundColor: '#DCFCE7' },
  badgeRed: { backgroundColor: '#FEE2E2' },
  badgeText: { fontSize: 10, fontWeight: '800' },
  textGreen: { color: '#15803D' },
  textRed: { color: '#B91C1C' },
  segBtn: { flex: 1, height: 38, borderRadius: 12, backgroundColor: '#F5F5F5', borderWidth: 1, borderColor: '#E5E5E5', justifyContent: 'center', alignItems: 'center' },
  segBtnActive: { backgroundColor: '#F97316', borderColor: '#F97316' },
  segBtnText: { fontSize: 11, fontWeight: '700', color: '#0A0A0A' },
  segBtnTextActive: { color: '#FFFFFF' },

  dockWrap: {
    paddingHorizontal: 18,
    paddingBottom: Platform.OS === 'ios' ? 18 : 14,
    paddingTop: 6,
    backgroundColor: 'transparent',
  },
  dock: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 6,
    gap: 6,
    borderWidth: 1,
    borderColor: '#EDEDED',
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  dockBtn: {
    flex: 1,
    height: 48,
    borderRadius: 18,
    backgroundColor: '#F9F9F9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  dockBtnActive: {
    backgroundColor: '#F97316',
    shadowColor: '#F97316',
    shadowOpacity: 0.35,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
});
