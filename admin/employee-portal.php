<?php
defined('ABSPATH') || exit;

trait Olama_Employee_Portal {
    // A normal admin page request has the current user's complete WordPress menu.
    public function load_portal() {
        if (!empty($_GET['view']) || defined('OLAMA_LEGACY_HUB') && OLAMA_LEGACY_HUB) return;
        if (!olama_dashboard_can_access()) wp_die('Forbidden', '', ['response'=>403]);
        nocache_headers();
        if (isset($_GET['portal_data'])) {
            if (!wp_verify_nonce($_SERVER['HTTP_X_OLAMA_NONCE'] ?? '', 'olama_portal')) wp_send_json_error([],403);
            $data = $this->portal_data();
            if ($_SERVER['REQUEST_METHOD'] === 'POST') {
                if (!is_string($_POST['pins'] ?? null)) wp_send_json_error([],400);
                $requested = json_decode(wp_unslash($_POST['pins']));
                $allowed = array_column($data['actions'],'id');
                if (!is_array($requested) ||
                    array_filter($requested,static fn($id)=>!is_string($id) || !in_array($id,$allowed,true)) ||
                    count(array_unique($requested)) !== count($requested)) wp_send_json_error([],400);
                $old = get_user_meta(get_current_user_id(),'olama_dashboard_quick_actions',true);
                // Preserve dormant IDs when a plugin or permission is temporarily unavailable.
                $saved = array_merge($requested,array_values(array_diff(is_array($old)?$old:[], $allowed)));
                update_user_meta(get_current_user_id(),'olama_dashboard_quick_actions',wp_slash($saved));
                if (get_user_meta(get_current_user_id(),'olama_dashboard_quick_actions',true) !== $saved) wp_send_json_error([],500);
                $data = $this->portal_data();
            }
            if ($_SERVER['REQUEST_METHOD'] === 'GET' && ($_SERVER['HTTP_X_OLAMA_HASH'] ?? '') === $data['hash']) {
                wp_send_json_success(['unchanged'=>true,'nonce'=>$data['nonce']]);
            }
            wp_send_json_success($data);
        }
        $data = $this->portal_data();
        require __DIR__.'/views/portal.php';
        exit;
    }

    public function portal_data() {
        global $wpdb;
        $user = wp_get_current_user();
        $admin = current_user_can('manage_options');
        $teacher = $this->can_use_teacher_attendance();
        $lang = function_exists('olama_erp_language') ? olama_erp_language() : (is_rtl()?'ar':'en');
        $t = static fn($en,$ar)=>$lang==='ar'?$ar:$en;
        $label = static function($group,$entry) use($lang) {
            $fallback = $entry['label'] ?? '';
            if (isset($entry['labels'][$lang])) return $entry['labels'][$lang];
            return function_exists('olama_erp_text') ? olama_erp_text($group,$entry['id'],$fallback) : $fallback;
        };
        $modules = $actions = $tasks = $agenda = [];
        $add = static function($id,$title,$url,$owner,$module='') use(&$actions) {
            if (!$id || !$url || isset($actions[$id])) return;
            $url = esc_url_raw($url,['http','https']);
            if (!$url) return;
            $strings = function_exists('olama_erp_strings') ? olama_erp_strings() : [];
            $aliases = implode(' ', array_merge($strings['actions'][$id] ?? [], $strings['modules'][$module] ?? []));
            $actions[$id] = compact('id','title','url','owner','module','aliases');
        };
        foreach ($this->build_registry() as $card) {
            if (empty($card['active'])) continue;
            $id = $card['id'];
            $name = $label('modules',$card);
            $before = count($actions);
            foreach ($card['submenus'] as $sub) {
                if (!current_user_can($sub['capability'] ?? $card['capability'])) continue;
                $add($sub['id'],$label('actions',$sub),$sub['url'],$name,$id);
            }
            if ($before === count($actions) && empty($card['submenus']) && current_user_can($card['capability'])) {
                $add($id.'.open',$name,$card['primary_url'],$name,$id);
            }
            if (count($actions)>$before) $modules[] = ['id'=>$id,'name'=>$name,'group'=>$card['category']??null];
        }
        $daily = $teacher ? $this->get_daily_tasks() : [];
        if ($this->can_use_monitor() && class_exists('Olama_School_Academic') && class_exists('Olama_Student_Evaluation_DB')) $daily['monitor']=['label'=>$t('Track attendance','متابعة الحضور')];
        foreach ($daily as $view=>$row) {
            if (isset($row['shortcode']) && !shortcode_exists($row['shortcode'])) continue;
            $key = 'daily.'.$view;
            $add($key,$row['label'],admin_url('admin.php?page=olama-dashboard&view='.$view),$t('Daily tasks','المهام اليومية'));
            $tasks[$key]='';
        }
        if (apply_filters('olama_dashboard_allow_profile', true) && current_user_can('read')) {
            $add('profile.my_profile',$t('My profile','ملفي الشخصي'),admin_url('profile.php'),$t('Account','الحساب'));
        }
        $now = current_datetime();
        $year = class_exists('Olama_School_Academic') ? Olama_School_Academic::get_active_year() : null;
        if (isset($actions['daily.monitor']) && $year && class_exists('Olama_Student_Evaluation_DB')) {
            require_once __DIR__.'/class-attendance-monitor.php';
            $date = $now->format('Y-m-d');
            $cache = 'olama_portal_monitor_'.$date;
            $pending = get_transient($cache);
            if ($pending === false) {
                $overview = Olama_Attendance_Monitor::overview($date);
                $pending = count($overview['pending']);
                set_transient($cache, $pending, 30);
            }
            if ($pending) $tasks['daily.monitor'] = $t('Missing sections','شعب لم تسجّل').' · '.$pending;
        }
        if ($year && isset($actions['school.academic.calendar'])) {
            foreach (Olama_School_Academic::get_events($year->id) as $event) {
                $date = $now->format('Y-m-d');
                if ($event->start_date <= $date && ($event->end_date ?: $event->start_date) >= $date) {
                    $agenda[] = [$t('All day','طوال اليوم'), $event->event_description, $actions['school.academic.calendar']['title'],'school.academic.calendar'];
                }
            }
        }
        if (isset($actions['daily.shifts']) && is_callable(['Olama_School_Shifts','get_teacher_weekly_shifts'])) {
            foreach (Olama_School_Shifts::get_teacher_weekly_shifts($user->ID) as $shift) {
                if ((int)$shift->day_of_week === (int)$now->format('w')) {
                    $agenda[] = [substr($shift->start_time,0,5),$shift->slot_label,$shift->location_name,'daily.shifts'];
                }
            }
        }
        if (isset($actions['daily.schedule']) && is_callable(['Olama_School_Admin','get_teacher_daily_schedule'])) {
            foreach (Olama_School_Admin::get_teacher_daily_schedule($user->ID,$now->format('l'),$now->format('Y-m-d')) as $lesson) {
                $agenda[] = [$t('Period ','الحصة ').$lesson->period_number,$lesson->subject_name,$lesson->grade_name.' · '.$lesson->section_name,'daily.schedule'];
            }
        }
        if (isset($actions['school.weekly_plans']) && $year && class_exists('Olama_School_Permissions') && Olama_School_Permissions::can('olama_approve_plans')) {
            $semester=Olama_School_Academic::get_active_semester();
            if ($semester) {
                $count=(int)$wpdb->get_var($wpdb->prepare("SELECT COUNT(*) FROM {$wpdb->prefix}olama_plans WHERE semester_id=%d AND status='submitted'",$semester->id));
                if ($count) $tasks=['school.weekly_plans'=>$t('Awaiting approval','بانتظار الاعتماد').' · '.$count]+$tasks;
            }
        }
        if ($teacher && isset($actions['school.weekly_plans']) && is_callable(['Olama_School_Admin','get_teacher_personal_stats'])) {
            $stats=Olama_School_Admin::get_teacher_personal_stats($user->ID);
            if ($stats['draft']) $tasks['school.weekly_plans']=$t('Drafts','مسودات').' · '.$stats['draft'];
        }
        $tasks = array_intersect_key(apply_filters('olama_portal_tasks',$tasks,$user,$actions),$actions);
        $agenda = array_values(array_filter(apply_filters('olama_portal_schedule',$agenda,$user),static fn($event)=>isset($actions[$event[3]??''])));
        $pins = get_user_meta($user->ID,'olama_dashboard_quick_actions',true);
        if (!is_array($pins)) {
            if ($admin) $pins=['daily.monitor','billing.invoices','messages.direct','stores.books_withdrawal','employees.shifts'];
            elseif ($teacher) $pins=['daily.attendance','daily.schedule','school.weekly_plans','student-evaluation.evaluate','media.library','profile.my_profile'];
            else $pins=$this->get_default_quick_actions($user,array_keys($actions));
        }
        $pins=array_values(array_unique(array_intersect($pins,array_keys($actions))));
        $school=get_option('olama_school_settings',[])['school_name_'.$lang]??'';
        $actions=array_values($actions);
        $role=$admin?$t('Administrator','مدير النظام'):($teacher?$t('Teacher','معلّم'):$t('Employee','موظف'));
        if (in_array('accountant',$user->roles,true)) $role=$t('Accountant','محاسب');
        if (in_array('supervisor',$user->roles,true)) $role=$t('Supervisor','مشرف');
        $switchBack = '';
        if (is_callable(['user_switching','get_old_user']) && is_callable(['user_switching','switch_back_url'])) {
            $original = user_switching::get_old_user();
            if ($original instanceof WP_User) $switchBack = html_entity_decode(user_switching::switch_back_url($original));
        }
        $payload=compact('switchBack','lang','school','role','modules','actions','tasks','agenda','pins')+[
            'date'=>$now->format('Y-m-d'),'year'=>$year->year_name??'','name'=>$user->display_name ?: $user->user_login,
            'admin'=>$admin?admin_url():'','revision'=>get_option('olama_portal_revision','').md5(wp_json_encode($this->plugin_versions())),
            'assets'=>filemtime(OLAMA_DASH_PATH.'assets/js/portal.js').'-'.filemtime(OLAMA_DASH_PATH.'assets/css/portal.css')
        ];
        return $payload+['hash'=>hash('sha256',wp_json_encode($payload)),'logout'=>html_entity_decode(wp_logout_url()),'nonce'=>wp_create_nonce('olama_portal')];
    }
}