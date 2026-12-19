<?php
if ( ! defined( 'WP_UNINSTALL_PLUGIN' ) ) {
	exit;
}
delete_option( 'salesrescue_settings' );
delete_option( 'salesrescue_status' );
wp_clear_scheduled_hook( 'salesrescue_pull_orders' );
