<?php
// Run with PHP CLI from a checkout containing Olama Core and Dashboard.
define('ABSPATH', __DIR__ . '/');
function add_action(...$args) {}
function add_filter(...$args) {}
function get_option($name, $default = false) {
    global $options;
    return $options[$name] ?? $default;
}
function check_portal($ok, $message) {
    if (!$ok) throw new RuntimeException($message);
}
require dirname(__DIR__, 2) . '/olama-core/includes/erp-language.php';
$options = ['WPLANG'=>'ar_JO'];
check_portal(olama_erp_rtl(), 'Regional Arabic locale should select RTL');
$options['olama_school_settings'] = ['default_lang'=>'en'];
check_portal(!olama_erp_rtl(), 'School English must override site Arabic');
check_portal(olama_erp_translate('المالية', 'المالية', 'olama-registration') === 'Finance', 'Translate Arabic source labels');
check_portal(olama_erp_translate('Other', 'Settings', 'another-plugin') === 'Other', 'Respect unrelated domains');
foreach (['en','ar'] as $language) {
    $options['olama_school_settings']['default_lang'] = $language;
    $names = [];
    foreach (['modules','actions'] as $group) {
        foreach (olama_erp_strings()[$group] as $key => $pair) {
            $value = olama_erp_text($group, $key);
            check_portal(preg_match('//u', $value) && trim($value) !== '', 'Invalid translation for '.$key);
            check_portal((bool)preg_match('/[\x{0600}-\x{06ff}]/u', $value) === ($language === 'ar'), 'Wrong language for '.$key);
        }
    }
    foreach (['school.dashboard','stores.dashboard','oracle.dashboard'] as $id) {
        $names[] = olama_erp_text('actions', $id);
    }
    check_portal(count(array_unique($names)) === 3, 'Ambiguous overview shortcuts');
}

$catalogs = glob(dirname(__DIR__, 2).'/olama-core/languages/erp/*.json');
check_portal(count($catalogs) >= 22, 'Missing ERP catalogs');
$entries = 0;
foreach ($catalogs as $file) {
    $module = basename($file, '.json');
    $pairs = json_decode(file_get_contents($file), true, 512, JSON_THROW_ON_ERROR);
    check_portal(olama_erp_module($module) === $module, 'Unregistered catalog '.$module);
    foreach (['ar','en'] as $language) {
        $options['olama_school_settings']['default_lang'] = $language;
        $labels = olama_erp_dictionary($language, $module);
        foreach ($pairs[$language] as $source => $label) {
            check_portal(is_string($label) && trim($label) !== '', "Empty $module label for $source");
            check_portal(($labels[$source] ?? null) === $label, "Unreachable $module label for $source");
            $format = '/%(?:[0-9]+\$)?[-+0-9.]*[sdif]/';
            preg_match_all($format, $source, $before);
            preg_match_all($format, $label, $after);
            check_portal($before === $after, "Format mismatch in $module for $source");
            ++$entries;
        }
    }
}
check_portal(olama_erp_module('olama-registration-reports') === 'invoice', 'Finance alias');
check_portal(olama_erp_module('olama-exam-management') === 'exam-management', 'Exam management routing');
check_portal(olama_erp_module('olama-exam-results') === 'exam-engine', 'Exam engine routing');
check_portal(olama_erp_ui('حفظ الطابق', 'olama-emis') === 'Save floor', 'EMIS floor controls');
check_portal(olama_erp_ui('بداية الدوام', 'attendance') === 'Shift starts', 'Attendance shift label');
check_portal(olama_erp_ui('Unknown record #12', 'attendance') === 'Unknown record #12', 'Unknown strings');
$options['olama_school_settings']['default_lang'] = 'ar';
check_portal(olama_erp_ui('Settings') === 'الإعدادات', 'Arabic settings');
echo "Portal translation checks passed for $entries entries.\n";
