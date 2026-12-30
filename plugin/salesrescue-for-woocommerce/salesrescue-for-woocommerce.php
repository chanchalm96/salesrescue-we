<?php
/**
 * Plugin Name:       SalesRescue for WooCommerce
 * Description:       Abandoned checkout recovery, courier risk check, fake order blocking, partial COD and order sync in one plugin. Just add your API key.
 * Version:           2.4.1
 * Requires at least: 6.2
 * Requires PHP:      7.4
 * Requires Plugins:  woocommerce
 * Author:            SalesRescue
 * Author URI:        https://salesrescue.com
 * License:           GPL-2.0-or-later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain:       salesrescue-for-woocommerce
 * WC requires at least: 7.0
 * WC tested up to:   10.4
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

define( 'SRFW_VERSION', '2.4.1' );
define( 'SRFW_FILE', __FILE__ );
if ( ! defined( 'SRFW_API_BASE' ) ) {
	define( 'SRFW_API_BASE', 'https://salesrescue.com' );
}

add_action(
	'before_woocommerce_init',
	function () {
		if ( class_exists( '\Automattic\WooCommerce\Utilities\FeaturesUtil' ) ) {
			\Automattic\WooCommerce\Utilities\FeaturesUtil::declare_compatibility( 'custom_order_tables', __FILE__, true );
			\Automattic\WooCommerce\Utilities\FeaturesUtil::declare_compatibility( 'cart_checkout_blocks', __FILE__, true );
		}
	}
);

final class SalesRescue_For_WooCommerce {
	const ADMIN_CSS = '.sr-wrap .sr-lead{font-size:14px;max-width:720px}
		.sr-card{background:#fff;border:1px solid #dcdcde;border-left-width:4px;border-radius:6px;padding:4px 18px 14px;margin:14px 0;max-width:760px}
		.sr-card h2{margin:12px 0 6px}
		.sr-card.sr-ok{border-left-color:#10b981}.sr-card.sr-bad{border-left-color:#d63638}.sr-card.sr-idle{border-left-color:#dba617}
		.column-salesrescue{width:120px}
		.sr-badge{display:inline-block;padding:2px 8px;border-radius:999px;font-size:12px;font-weight:600;line-height:18px;white-space:nowrap}
		.sr-low{background:#d1fae5;color:#065f46}.sr-medium{background:#fef3c7;color:#92400e}.sr-high{background:#fee2e2;color:#991b1b}.sr-none{background:#f0f0f1;color:#50575e}
		.sr-sub{display:block;color:#646970;font-size:11px;margin-top:2px}
		.sr-wrap .form-table{max-width:1180px}
		.sr-wrap .sr-cell{position:relative}
		.sr-guide{background:#f6f7f7;border:1px solid #e0e0e0;border-radius:8px;padding:10px 14px;margin-top:10px;max-width:520px}
		.sr-guide-title{margin:0 0 4px!important;font-weight:600;color:#1d2327}
		.sr-guide-title .dashicons{color:#dba617;font-size:18px;width:18px;height:18px;vertical-align:-3px}
		.sr-guide ol{margin:4px 0 4px 18px;color:#50575e;font-size:13px}
		.sr-guide li{margin:2px 0}
		.sr-guide .button{margin-top:6px}
		@media (min-width:1100px){
		.sr-wrap .sr-cell{display:grid;grid-template-columns:minmax(0,1fr) 380px;column-gap:28px;align-items:start}
		.sr-wrap .sr-cell>.sr-guide{grid-column:2;grid-row:1 / span 6;margin-top:0}
		}';

	const OPTION       = 'salesrescue_settings';
	const STATUS       = 'salesrescue_status';
	const META_RISK    = '_salesrescue_risk';
	const META_TRX     = '_salesrescue_advance_trx';
	const META_LEAD    = '_salesrescue_lead_id';
	const META_ADDR    = '_salesrescue_address_sig';
	const CRON_HOOK    = 'salesrescue_pull_orders';
	const FIELD        = 'salesrescue_trx';
	const BLOCK_FIELD  = 'salesrescue/advance-trx';
	const OTP_FIELD    = 'salesrescue_otp';
	const BLOCK_OTP    = 'salesrescue/otp-code';
	const SESSION_RISK = 'salesrescue_risk';

	/** @var SalesRescue_For_WooCommerce|null */
	private static $instance = null;

	public static function instance() {
		if ( null === self::$instance ) {
			self::$instance = new self();
		}
		return self::$instance;
	}

	private function __construct() {
		add_action( 'plugins_loaded', array( $this, 'boot' ) );
	}

	public function boot() {
		add_action( 'admin_menu', array( $this, 'admin_menu' ), 60 );
		add_action( 'admin_init', array( $this, 'register_settings' ) );
		add_action( 'admin_post_salesrescue_test', array( $this, 'handle_test' ) );
		add_action( 'add_option_' . self::OPTION, array( $this, 'after_save' ), 10, 0 );
		add_action( 'update_option_' . self::OPTION, array( $this, 'after_save' ), 10, 0 );
		add_action( 'admin_notices', array( $this, 'admin_notice' ) );
		add_filter( 'plugin_action_links_' . plugin_basename( SRFW_FILE ), array( $this, 'action_links' ) );

		if ( ! class_exists( 'WooCommerce' ) ) {
			return;
		}

		// 1. Abandoned checkout capture.
		add_action( 'wp_enqueue_scripts', array( $this, 'enqueue_capture' ) );
		add_action( 'wp_ajax_salesrescue_capture', array( $this, 'ajax_capture' ) );
		add_action( 'wp_ajax_nopriv_salesrescue_capture', array( $this, 'ajax_capture' ) );

		// 2. Risk check, fake order block and partial COD at checkout (classic + block checkout).
		add_action( 'woocommerce_after_checkout_validation', array( $this, 'classic_checkout_validation' ), 20, 2 );
		add_action( 'woocommerce_review_order_before_submit', array( $this, 'render_advance_box' ) );
		add_action( 'woocommerce_checkout_order_processed', array( $this, 'classic_order_processed' ), 20, 3 );
		add_action( 'woocommerce_store_api_checkout_update_order_from_request', array( $this, 'block_checkout_validation' ), 20, 2 );
		add_action( 'woocommerce_init', array( $this, 'register_block_field' ) );
		add_filter( 'woocommerce_cod_process_payment_order_status', array( $this, 'cod_status_for_risky' ), 20, 2 );

		// 3. Order sync: placed, completed, cancelled, returned…
		add_action( 'woocommerce_order_status_changed', array( $this, 'order_status_changed' ), 20, 4 );
		add_action( 'woocommerce_update_order', array( $this, 'order_edited' ), 20, 2 );

		// 4. Risk badge in the orders list.
		add_filter( 'manage_edit-shop_order_columns', array( $this, 'add_column' ), 20 );
		add_action( 'manage_shop_order_posts_custom_column', array( $this, 'render_column_legacy' ), 20, 2 );
		add_filter( 'manage_woocommerce_page_wc-orders_columns', array( $this, 'add_column' ), 20 );
		add_action( 'manage_woocommerce_page_wc-orders_custom_column', array( $this, 'render_column_hpos' ), 20, 2 );
		add_action( 'admin_enqueue_scripts', array( $this, 'admin_css' ) );
		add_action( 'admin_enqueue_scripts', array( $this, 'live_column_script' ) );
		add_action( 'wp_ajax_salesrescue_live', array( $this, 'live_column_ajax' ) );

		// 5. Orders SalesRescue asks for (a lead confirmed on a call): pushed to us, or picked up every 5 minutes.
		add_action( 'rest_api_init', array( $this, 'register_rest' ) );
		add_filter( 'cron_schedules', array( $this, 'cron_schedule' ) );
		add_action( self::CRON_HOOK, array( $this, 'pull_orders' ) );
		add_action( self::CRON_HOOK, array( $this, 'sync_stock' ) );
		if ( '' !== self::key() && ! wp_next_scheduled( self::CRON_HOOK ) ) {
			wp_schedule_event( time() + 60, 'salesrescue_5min', self::CRON_HOOK );
		}
	}

	/* ------------------------------------------------------------------ settings */

	public static function defaults() {
		return array(
			'api_key'        => '',
			'capture'        => 'yes',
			'capture_scope'  => 'checkout',
			'risk'           => 'yes',
			'risk_cod_only'  => 'yes',
			'block'          => 'yes',
			'advance'        => 'yes',
			'hold_risky'     => 'yes',
			'order_sync'     => 'yes',
			'buyer_lang'     => 'bn',
		);
	}

	public static function settings() {
		$saved = get_option( self::OPTION, array() );
		return wp_parse_args( is_array( $saved ) ? $saved : array(), self::defaults() );
	}

	private static function on( $key ) {
		$settings = self::settings();
		return 'yes' === $settings[ $key ] && '' !== $settings['api_key'];
	}

	/**
	 * Text the buyer sees at checkout. Bangladeshi buyers read Bangla best, so by default it is Bangla
	 * even on an English site; the shop can switch to the site's language in the settings.
	 */
	private static function bt( $text, $bangla ) {
		return 'site' === self::settings()['buyer_lang'] ? $text : $bangla;
	}

	/** The bKash/Nagad app menu the buyer uses: Send Money (personal number) or Payment (merchant). */
	private static function pay_label( $data ) {
		return ( isset( $data['payMode'] ) && 'payment' === $data['payMode'] ) ? 'Payment' : 'Send Money';
	}

	/** Plan names come from the panel in Bangla; show them in the site's language. */
	private static function plan_name( $name ) {
		switch ( $name ) {
			case 'স্টার্টার':
				return __( 'Starter', 'salesrescue-for-woocommerce' );
			case 'গ্রোথ':
				return __( 'Growth', 'salesrescue-for-woocommerce' );
			case 'প্রো':
				return __( 'Pro', 'salesrescue-for-woocommerce' );
			case 'ট্রায়াল':
				return __( 'Trial', 'salesrescue-for-woocommerce' );
			case 'ফ্রি ট্রায়াল':
				return __( 'Free trial', 'salesrescue-for-woocommerce' );
			case 'স্ট্যান্ডার্ড':
				return __( 'Standard', 'salesrescue-for-woocommerce' );
			default:
				return $name;
		}
	}

	private static function key() {
		return trim( (string) self::settings()['api_key'] );
	}

	public function register_settings() {
		register_setting(
			'salesrescue',
			self::OPTION,
			array(
				'type'              => 'array',
				'sanitize_callback' => array( $this, 'sanitize' ),
				'default'           => self::defaults(),
			)
		);
	}

	public function sanitize( $input ) {
		$input = is_array( $input ) ? $input : array();
		$out   = array();
		$out['api_key'] = isset( $input['api_key'] ) ? preg_replace( '/[^A-Za-z0-9_\-]/', '', (string) $input['api_key'] ) : '';
		foreach ( array( 'capture', 'risk', 'risk_cod_only', 'block', 'advance', 'hold_risky', 'order_sync' ) as $flag ) {
			$out[ $flag ] = ! empty( $input[ $flag ] ) ? 'yes' : 'no';
		}
		$out['capture_scope'] = ( isset( $input['capture_scope'] ) && 'all' === $input['capture_scope'] ) ? 'all' : 'checkout';
		$out['buyer_lang']    = ( isset( $input['buyer_lang'] ) && 'site' === $input['buyer_lang'] ) ? 'site' : 'bn';
		$old = self::settings();
		if ( $old['api_key'] !== $out['api_key'] ) {
			delete_option( self::STATUS );
		}
		return $out;
	}

	public function admin_menu() {
		$parent = class_exists( 'WooCommerce' ) ? 'woocommerce' : 'options-general.php';
		add_submenu_page( $parent, 'SalesRescue', 'SalesRescue', 'manage_woocommerce', 'salesrescue', array( $this, 'settings_page' ) );
	}

	public function action_links( $links ) {
		$url = admin_url( 'admin.php?page=salesrescue' );
		array_unshift( $links, '<a href="' . esc_url( $url ) . '">' . esc_html__( 'Settings', 'salesrescue-for-woocommerce' ) . '</a>' );
		return $links;
	}

	public function admin_notice() {
		if ( ! current_user_can( 'manage_woocommerce' ) ) {
			return;
		}
		// Only on the Dashboard and Plugins screens, never across the whole admin.
		$screen = function_exists( 'get_current_screen' ) ? get_current_screen() : null;
		if ( ! $screen || ! in_array( $screen->id, array( 'dashboard', 'plugins' ), true ) ) {
			return;
		}
		if ( ! class_exists( 'WooCommerce' ) ) {
			echo '<div class="notice notice-error"><p><strong>SalesRescue:</strong> ' . esc_html( __( 'This plugin needs WooCommerce.', 'salesrescue-for-woocommerce' ) ) . '</p></div>';
			return;
		}
		if ( '' === self::key() ) {
			$url = admin_url( 'admin.php?page=salesrescue' );
			echo '<div class="notice notice-warning"><p><strong>SalesRescue:</strong> ' . esc_html( __( 'Add your API key to turn it on.', 'salesrescue-for-woocommerce' ) ) . ' <a href="' . esc_url( $url ) . '">' . esc_html( __( 'Set up now →', 'salesrescue-for-woocommerce' ) ) . '</a></p></div>';
		}
	}

	/** Checks the connection right after the settings are saved, so the owner sees the result at once. */
	public function after_save() {
		if ( '' !== self::key() ) {
			self::test_connection();
		}
	}

	public function handle_test() {
		if ( ! current_user_can( 'manage_woocommerce' ) ) {
			wp_die( 'Not allowed' );
		}
		check_admin_referer( 'salesrescue_test' );
		self::test_connection();
		wp_safe_redirect( admin_url( 'admin.php?page=salesrescue&tested=1' ) );
		exit;
	}

	/** Calls SalesRescue with the saved key and remembers the answer for the status card. */
	public static function test_connection() {
		$result = self::api( 'verify', array( 'site' => home_url() ), 10 );
		$status = array(
			'ok'      => ! empty( $result['ok'] ),
			'checked' => time(),
			'error'   => isset( $result['error'] ) ? (string) $result['error'] : '',
			'store'   => isset( $result['store'] ) && is_array( $result['store'] ) ? $result['store'] : array(),
			'latest'  => isset( $result['latestVersion'] ) ? (string) $result['latestVersion'] : '',
		);
		update_option( self::STATUS, $status, false );
		return $status;
	}

	public function settings_page() {
		if ( ! current_user_can( 'manage_woocommerce' ) ) {
			return;
		}
		$s      = self::settings();
		$status = get_option( self::STATUS, array() );
		$ok     = ! empty( $status['ok'] );
		$store  = $ok && ! empty( $status['store'] ) ? $status['store'] : array();
		$panel  = SRFW_API_BASE . '/dashboard';
		?>
		<div class="wrap sr-wrap">
			<h1>SalesRescue</h1>
			<p class="sr-lead"><?php echo esc_html( __( 'Catches abandoned checkouts, stops fake and risky COD orders, and sends every order to your SalesRescue panel.', 'salesrescue-for-woocommerce' ) ); ?></p>

			<div class="sr-card <?php echo $ok ? 'sr-ok' : ( '' === $s['api_key'] ? 'sr-idle' : 'sr-bad' ); ?>">
				<?php if ( '' === $s['api_key'] ) : ?>
					<h2><?php echo esc_html( __( '1. Add your API key', 'salesrescue-for-woocommerce' ) ); ?></h2>
					<p><?php echo esc_html( __( 'In your SalesRescue panel, open Connections, copy the API key, paste it below and click Save.', 'salesrescue-for-woocommerce' ) ); ?> <a href="<?php echo esc_url( $panel ); ?>" target="_blank" rel="noopener"><?php echo esc_html( __( 'Open panel ↗', 'salesrescue-for-woocommerce' ) ); ?></a></p>
				<?php elseif ( $ok ) : ?>
					<h2>✓ <?php echo esc_html( __( 'Connected:', 'salesrescue-for-woocommerce' ) ); ?> <?php echo esc_html( isset( $store['name'] ) ? $store['name'] : '' ); ?></h2>
					<p>
						<?php if ( ! empty( $store['plan'] ) ) : ?><?php echo esc_html( __( 'Plan:', 'salesrescue-for-woocommerce' ) ); ?> <strong><?php echo esc_html( self::plan_name( $store['plan'] ) ); ?></strong> · <?php endif; ?>
						<?php echo ! empty( $store['active'] ) ? esc_html( __( 'All features on', 'salesrescue-for-woocommerce' ) ) : '<strong>' . esc_html( __( 'Plan expired, features are off. Renew from your panel.', 'salesrescue-for-woocommerce' ) ) . '</strong>'; ?>
						· <?php echo esc_html( sprintf( /* translators: %s: how long ago, e.g. 5 mins */ __( 'Last checked %s ago', 'salesrescue-for-woocommerce' ), human_time_diff( (int) $status['checked'] ) ) ); ?>
					</p>
					<?php if ( ! empty( $status['latest'] ) && version_compare( $status['latest'], SRFW_VERSION, '>' ) ) : ?>
						<p><strong><?php echo esc_html( sprintf( /* translators: %s: plugin version number */ __( 'Version %s is available.', 'salesrescue-for-woocommerce' ), $status['latest'] ) ); ?></strong> <a href="<?php echo esc_url( admin_url( 'plugins.php' ) ); ?>"><?php echo esc_html( __( 'Go to Plugins and click “update now” under SalesRescue.', 'salesrescue-for-woocommerce' ) ); ?></a></p>
					<?php endif; ?>
				<?php else : ?>
					<h2>✗ <?php echo esc_html( __( 'Not connected', 'salesrescue-for-woocommerce' ) ); ?></h2>
					<p><?php echo esc_html( ! empty( $status['error'] ) ? $status['error'] : __( 'Add your API key and click Save. The connection is checked automatically.', 'salesrescue-for-woocommerce' ) ); ?></p>
				<?php endif; ?>
				<?php if ( '' !== $s['api_key'] ) : ?>
					<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
						<input type="hidden" name="action" value="salesrescue_test" />
						<?php wp_nonce_field( 'salesrescue_test' ); ?>
						<button class="button"><?php echo esc_html( __( 'Test connection', 'salesrescue-for-woocommerce' ) ); ?></button>
						<a class="button button-link" href="<?php echo esc_url( $panel ); ?>" target="_blank" rel="noopener"><?php echo esc_html( __( 'SalesRescue panel ↗', 'salesrescue-for-woocommerce' ) ); ?></a>
					</form>
				<?php endif; ?>
			</div>

			<form method="post" action="options.php">
				<?php settings_fields( 'salesrescue' ); ?>
				<table class="form-table" role="presentation">
					<tr>
						<th scope="row"><label for="sr-key">API key</label></th>
						<td class="sr-cell"><input id="sr-key" type="password" autocomplete="off" class="regular-text code" name="<?php echo esc_attr( self::OPTION ); ?>[api_key]" value="<?php echo esc_attr( $s['api_key'] ); ?>" placeholder="sr_live_..." />
						<p class="description"><?php echo esc_html( __( 'The API key from Connections in your panel. Keep it secret.', 'salesrescue-for-woocommerce' ) ); ?></p>
						<?php $this->guide( __( 'Where to find your API key', 'salesrescue-for-woocommerce' ), array( __( 'Log in to your SalesRescue panel.', 'salesrescue-for-woocommerce' ), __( 'Open Connection hub from the left menu.', 'salesrescue-for-woocommerce' ), __( 'In the purple WordPress plugin card, click Copy next to API key.', 'salesrescue-for-woocommerce' ), __( 'Paste it here and click Save. You\'ll see a green Connected message.', 'salesrescue-for-woocommerce' ) ), array( SRFW_API_BASE . '/dashboard', __( 'Open SalesRescue panel ↗', 'salesrescue-for-woocommerce' ) ) ); ?></td>
					</tr>
					<?php
					$this->toggle( $s, 'capture', __( 'Abandoned checkout capture', 'salesrescue-for-woocommerce' ), __( 'When a customer types a phone number and leaves, it shows up as a lead in your panel and gets a Bangla SMS at the right time.', 'salesrescue-for-woocommerce' ), array( __( 'A customer types a phone number at checkout and leaves without ordering.', 'salesrescue-for-woocommerce' ), __( 'Within seconds it shows in your panel under Leads & orders.', 'salesrescue-for-woocommerce' ), __( 'A recovery SMS goes out on its own (set up SMS in panel Settings).', 'salesrescue-for-woocommerce' ), __( 'If they order later, the lead turns Recovered and no more SMS is sent.', 'salesrescue-for-woocommerce' ) ) );
					?>
					<tr>
						<th scope="row"><?php echo esc_html( __( 'Where', 'salesrescue-for-woocommerce' ) ); ?></th>
						<td class="sr-cell">
							<label><input type="radio" name="<?php echo esc_attr( self::OPTION ); ?>[capture_scope]" value="checkout" <?php checked( $s['capture_scope'], 'checkout' ); ?> /> <?php echo esc_html( __( 'Checkout page only (recommended)', 'salesrescue-for-woocommerce' ) ); ?></label><br />
							<label><input type="radio" name="<?php echo esc_attr( self::OPTION ); ?>[capture_scope]" value="all" <?php checked( $s['capture_scope'], 'all' ); ?> /> <?php echo esc_html( __( 'All pages (if a landing page has an order form)', 'salesrescue-for-woocommerce' ) ); ?></label>
							<?php $this->guide( __( 'Which one to pick', 'salesrescue-for-woocommerce' ), array( __( 'Checkout page only: best for most WooCommerce shops.', 'salesrescue-for-woocommerce' ), __( 'All pages: pick this if you take orders from a landing page form (Elementor, etc.).', 'salesrescue-for-woocommerce' ) ) ); ?>
						</td>
					</tr>
					<tr>
						<th scope="row"><?php echo esc_html( __( 'Checkout messages for buyers', 'salesrescue-for-woocommerce' ) ); ?></th>
						<td class="sr-cell">
							<label><input type="radio" name="<?php echo esc_attr( self::OPTION ); ?>[buyer_lang]" value="bn" <?php checked( $s['buyer_lang'], 'bn' ); ?> /> <?php echo esc_html( __( 'Bangla (recommended)', 'salesrescue-for-woocommerce' ) ); ?></label><br />
							<label><input type="radio" name="<?php echo esc_attr( self::OPTION ); ?>[buyer_lang]" value="site" <?php checked( $s['buyer_lang'], 'site' ); ?> /> <?php echo esc_html( __( 'The site\'s language', 'salesrescue-for-woocommerce' ) ); ?></label>
							<p class="description"><?php echo esc_html( __( 'The advance, SMS code and blocked-number messages your buyers see at checkout. Bangla works best for buyers in Bangladesh, even on an English site.', 'salesrescue-for-woocommerce' ) ); ?></p>
						</td>
					</tr>
					<?php
					$this->toggle( $s, 'risk', __( 'Courier risk check before the order', 'salesrescue-for-woocommerce' ), __( 'Checks the phone number\'s courier delivery ratio when the order is placed. The result shows in the order note and the orders list.', 'salesrescue-for-woocommerce' ), array( __( 'The customer clicks Place order.', 'salesrescue-for-woocommerce' ), __( 'We check the number\'s courier delivery history in about a second.', 'salesrescue-for-woocommerce' ), __( 'The result appears in the order note and in the SalesRescue column of the Orders list.', 'salesrescue-for-woocommerce' ), __( 'Use it to decide which orders to call and confirm before shipping.', 'salesrescue-for-woocommerce' ) ) );
					$this->toggle( $s, 'risk_cod_only', __( 'Cash on delivery orders only', 'salesrescue-for-woocommerce' ), __( 'Prepaid orders are not checked.', 'salesrescue-for-woocommerce' ), array( __( 'On (recommended): only cash on delivery orders are checked.', 'salesrescue-for-woocommerce' ), __( 'Off: prepaid orders are checked too.', 'salesrescue-for-woocommerce' ) ) );
					$this->toggle( $s, 'block', __( 'Block listed numbers', 'salesrescue-for-woocommerce' ), __( 'Numbers you blocked in your panel can\'t place orders.', 'salesrescue-for-woocommerce' ), array( __( 'In your panel, open Risk Guard & blacklist and add the number.', 'salesrescue-for-woocommerce' ), __( 'At checkout that number sees a polite message and can\'t order.', 'salesrescue-for-woocommerce' ), __( 'Remove it from the list to allow orders again.', 'salesrescue-for-woocommerce' ) ) );
					$this->toggle( $s, 'advance', __( 'Advance delivery charge for risky numbers', 'salesrescue-for-woocommerce' ), __( 'If the ratio is low, the customer is asked to send an advance by bKash/Nagad and enter the TrxID. The amount and numbers come from your panel settings.', 'salesrescue-for-woocommerce' ), array( __( 'In panel Settings, turn on partial COD and add your bKash/Nagad number and amount.', 'salesrescue-for-woocommerce' ), __( 'A risky number sees the amount and your number at checkout.', 'salesrescue-for-woocommerce' ), __( 'The customer sends money, types the TrxID and places the order.', 'salesrescue-for-woocommerce' ), __( 'The TrxID is saved in the order note. Check it in your bKash/Nagad app before shipping.', 'salesrescue-for-woocommerce' ) ) );
					$this->toggle( $s, 'hold_risky', __( 'Put risky COD orders On hold', 'salesrescue-for-woocommerce' ), __( 'A cash on delivery order from a risky number starts as On hold instead of Processing, so nobody ships it before a confirmation call.', 'salesrescue-for-woocommerce' ), array( __( 'Call the customer from your SalesRescue panel.', 'salesrescue-for-woocommerce' ), __( 'If they confirm, change the order to Processing and ship it.', 'salesrescue-for-woocommerce' ) ) );
					$this->toggle( $s, 'order_sync', __( 'Order sync', 'salesrescue-for-woocommerce' ), __( 'New orders and status changes (Completed, Cancelled, Refunded…) go to your panel. Customers who ordered get no recovery SMS.', 'salesrescue-for-woocommerce' ), array( __( 'Every new order is sent to your panel.', 'salesrescue-for-woocommerce' ), __( 'Status changes (Completed, Cancelled, Refunded) update it there too.', 'salesrescue-for-woocommerce' ), __( 'Customers who ordered get no recovery SMS, and your reports stay correct.', 'salesrescue-for-woocommerce' ) ) );
					?>
				</table>
				<?php submit_button( __( 'Save changes', 'salesrescue-for-woocommerce' ) ); ?>
			</form>
			<p class="description"><?php echo esc_html( sprintf( /* translators: %s: plugin version number */ __( 'If SalesRescue doesn\'t answer for any reason, orders still go through. Your sales never stop. Version %s', 'salesrescue-for-woocommerce' ), SRFW_VERSION ) ); ?></p>
		</div>
		<?php
	}

	private function toggle( $s, $key, $label, $help, $steps = array() ) {
		?>
		<tr>
			<th scope="row"><?php echo esc_html( $label ); ?></th>
			<td class="sr-cell"><label><input type="checkbox" name="<?php echo esc_attr( self::OPTION . '[' . $key . ']' ); ?>" value="1" <?php checked( $s[ $key ], 'yes' ); ?> /> <?php echo esc_html( __( 'On', 'salesrescue-for-woocommerce' ) ); ?></label>
			<p class="description"><?php echo esc_html( $help ); ?></p>
			<?php
			if ( $steps ) {
				$this->guide( __( 'How it works', 'salesrescue-for-woocommerce' ), $steps );
			}
			?>
			</td>
		</tr>
		<?php
	}

	/** A short step-by-step guide shown beside a setting. Each step is a translated string. */
	private function guide( $title, $steps, $link = null ) {
		?>
		<aside class="sr-guide">
			<p class="sr-guide-title"><span class="dashicons dashicons-lightbulb" aria-hidden="true"></span> <?php echo esc_html( $title ); ?></p>
			<ol>
				<?php foreach ( $steps as $step ) : ?>
					<li><?php echo esc_html( $step ); ?></li>
				<?php endforeach; ?>
			</ol>
			<?php if ( $link ) : ?>
				<a class="button button-small" href="<?php echo esc_url( $link[0] ); ?>" target="_blank" rel="noopener"><?php echo esc_html( $link[1] ); ?></a>
			<?php endif; ?>
		</aside>
		<?php
	}

	/** Styles for the settings page and the orders list column, only on those screens. */
	public function admin_css() {
		$screen = function_exists( 'get_current_screen' ) ? get_current_screen() : null;
		if ( ! $screen || ( false === strpos( (string) $screen->id, 'salesrescue' ) && ! self::on_orders_screen() ) ) {
			return;
		}
		wp_register_style( 'salesrescue-admin', false, array(), SRFW_VERSION );
		wp_enqueue_style( 'salesrescue-admin' );
		wp_add_inline_style( 'salesrescue-admin', self::ADMIN_CSS );
	}

	/* ------------------------------------------------------------------ API */

	/**
	 * POSTs JSON to SalesRescue. Returns the decoded answer, or ['ok'=>false,'error'=>...].
	 */
	public static function api( $path, $body, $timeout = 8, $blocking = true ) {
		$key = self::key();
		if ( '' === $key ) {
			return array( 'ok' => false, 'error' => __( 'No API key added.', 'salesrescue-for-woocommerce' ) );
		}
		$response = wp_remote_post(
			rtrim( SRFW_API_BASE, '/' ) . '/api/plugin/' . $path,
			array(
				'timeout'  => $timeout,
				'blocking' => $blocking,
				'headers'  => array(
					'Content-Type'         => 'application/json',
					'X-SalesRescue-Key'    => $key,
					'X-SalesRescue-Plugin' => SRFW_VERSION,
					'X-SalesRescue-Site'   => home_url( '/' ),
				),
				'body'     => wp_json_encode( $body ),
			)
		);
		if ( ! $blocking ) {
			return array( 'ok' => true );
		}
		if ( is_wp_error( $response ) ) {
			return array( 'ok' => false, 'error' => __( 'Could not reach SalesRescue: ', 'salesrescue-for-woocommerce' ) . $response->get_error_message() );
		}
		if ( 401 === (int) wp_remote_retrieve_response_code( $response ) ) {
			return array( 'ok' => false, 'error' => __( 'This API key is not correct. Copy it again from Connections in your panel.', 'salesrescue-for-woocommerce' ) );
		}
		$data = json_decode( (string) wp_remote_retrieve_body( $response ), true );
		if ( is_array( $data ) ) {
			$data['http'] = (int) wp_remote_retrieve_response_code( $response );
		}
		if ( ! is_array( $data ) ) {
			return array( 'ok' => false, 'error' => sprintf( /* translators: %d: HTTP status code */ __( 'SalesRescue sent an unexpected answer (HTTP %d).', 'salesrescue-for-woocommerce' ), (int) wp_remote_retrieve_response_code( $response ) ) );
		}
		return $data;
	}

	/* ------------------------------------------------------------------ 1. capture */

	public function enqueue_capture() {
		if ( ! self::on( 'capture' ) || is_admin() ) {
			return;
		}
		$scope = self::settings()['capture_scope'];
		if ( 'checkout' === $scope ) {
			if ( ! function_exists( 'is_checkout' ) || ! is_checkout() ) {
				return;
			}
			if ( function_exists( 'is_order_received_page' ) && is_order_received_page() ) {
				return;
			}
		}
		wp_enqueue_script( 'salesrescue-capture', plugins_url( 'assets/capture.js', SRFW_FILE ), array(), SRFW_VERSION, array( 'in_footer' => true, 'strategy' => 'defer' ) );
		// The API key stays on the server: the page sends the checkout to this site, which relays it.
		$config = array(
			'endpoint' => admin_url( 'admin-ajax.php' ),
			'nonce'    => wp_create_nonce( 'salesrescue_capture' ),
		);
		$inline = 'window.SalesRescueConfig=' . wp_json_encode( $config ) . ';';
		$cart   = self::cart_for_capture();
		if ( $cart ) {
			$inline .= 'window.SalesRescue=' . wp_json_encode( $cart ) . ';';
		}
		wp_add_inline_script( 'salesrescue-capture', $inline, 'before' );
	}

	/**
	 * Receives the checkout fields typed so far (from assets/capture.js on this site) and relays them
	 * to SalesRescue from the server, with the API key in a header. Open to visitors like any checkout
	 * form, so it checks the page nonce and limits how often one visitor can send.
	 */
	public function ajax_capture() {
		if ( ! self::on( 'capture' ) ) {
			wp_send_json_error( null, 403 );
		}
		if ( ! check_ajax_referer( 'salesrescue_capture', 'nonce', false ) ) {
			wp_send_json_error( null, 403 );
		}
		$ip       = isset( $_SERVER['REMOTE_ADDR'] ) ? sanitize_text_field( wp_unslash( $_SERVER['REMOTE_ADDR'] ) ) : '';
		$rate_key = 'srfw_cap_' . md5( $ip );
		$count    = (int) get_transient( $rate_key );
		if ( $count >= 60 ) {
			wp_send_json_error( null, 429 );
		}
		set_transient( $rate_key, $count + 1, 10 * MINUTE_IN_SECONDS );

		$phone = isset( $_POST['phone'] ) ? sanitize_text_field( wp_unslash( $_POST['phone'] ) ) : '';
		if ( '' === self::normalize_phone( $phone ) ) {
			wp_send_json_error( null, 400 );
		}
		$payload = array(
			'source'         => 'snippet',
			'phone'          => $phone,
			'customerName'   => isset( $_POST['customerName'] ) ? sanitize_text_field( wp_unslash( $_POST['customerName'] ) ) : '',
			'address'        => isset( $_POST['address'] ) ? sanitize_textarea_field( wp_unslash( $_POST['address'] ) ) : '',
			'productSummary' => isset( $_POST['productSummary'] ) ? sanitize_text_field( wp_unslash( $_POST['productSummary'] ) ) : '',
			'cartValue'      => isset( $_POST['cartValue'] ) ? absint( $_POST['cartValue'] ) : 0,
			'buyerIp'        => $ip,
		);
		// The cart comes from this site's own session, not from the browser.
		$cart = self::cart_for_capture();
		if ( $cart ) {
			$payload['items']     = $cart['items'];
			$payload['shipping']  = $cart['shipping'];
			$payload['cartValue'] = (int) round( $cart['cartValue'] );
		}
		self::api( 'capture', $payload, 5, false );
		wp_send_json_success();
	}

	/** A Bangladeshi mobile number as 01XXXXXXXXX (Bangla digits and +880 accepted), or ''. */
	private static function normalize_phone( $value ) {
		$digits = strtr( (string) $value, array( '০' => '0', '১' => '1', '২' => '2', '৩' => '3', '৪' => '4', '৫' => '5', '৬' => '6', '৭' => '7', '৮' => '8', '৯' => '9' ) );
		$digits = preg_replace( '/\D/', '', $digits );
		if ( 0 === strpos( $digits, '880' ) ) {
			$digits = '0' . substr( $digits, 3 );
		} elseif ( 10 === strlen( $digits ) && '1' === $digits[0] ) {
			$digits = '0' . $digits;
		}
		return preg_match( '/^01[3-9]\d{8}$/', $digits ) ? $digits : '';
	}

	/** The cart lines, so a confirmed lead can later become the same WooCommerce order. */
	private static function cart_for_capture() {
		if ( ! function_exists( 'WC' ) || ! WC()->cart || WC()->cart->is_empty() ) {
			return null;
		}
		$items = array();
		foreach ( WC()->cart->get_cart() as $line ) {
			$product = isset( $line['data'] ) ? $line['data'] : null;
			if ( ! $product instanceof WC_Product ) {
				continue;
			}
			$qty     = max( 1, (int) $line['quantity'] );
			$items[] = array(
				'productId'   => (int) $line['product_id'],
				'variationId' => (int) $line['variation_id'],
				'qty'         => $qty,
				'name'        => wp_strip_all_tags( $product->get_name() ),
				'price'       => (float) wc_get_price_to_display( $product ),
			);
			if ( count( $items ) >= 30 ) {
				break;
			}
		}
		return array(
			'items'     => $items,
			'shipping'  => (float) WC()->cart->get_shipping_total(),
			'cartValue' => (float) WC()->cart->get_total( 'edit' ),
		);
	}

	/* ------------------------------------------------------------------ 2. risk at checkout */

	/** Asks SalesRescue about this phone once per checkout (cached in the session for 10 minutes). */
	private function risk_for( $phone, $state, $city, $address ) {
		$cache_key = 'sr_' . md5( $phone . '|' . $state . '|' . $city );
		$session   = function_exists( 'WC' ) && WC()->session ? WC()->session : null;
		if ( $session ) {
			$cached = $session->get( self::SESSION_RISK );
			if ( is_array( $cached ) && isset( $cached['key'], $cached['at'], $cached['data'] ) && $cached['key'] === $cache_key && time() - (int) $cached['at'] < 600 ) {
				return $cached['data'];
			}
		}
		$data = self::api(
			'risk',
			array(
				'phone'   => $phone,
				'state'   => $state,
				'city'    => $city,
				'address' => $address,
				'total'   => self::cart_total(),
			),
			8
		);
		if ( empty( $data['ok'] ) ) {
			// SalesRescue unreachable or key wrong: never stop the sale.
			$data = array( 'ok' => true, 'decision' => 'allow', 'reason' => 'unavailable' );
		}
		if ( $session ) {
			$session->set( self::SESSION_RISK, array( 'key' => $cache_key, 'at' => time(), 'data' => $data, 'phone' => $phone ) );
		}
		return $data;
	}

	private static function clean_trx( $value ) {
		$value = strtoupper( preg_replace( '/[^A-Za-z0-9]/', '', (string) $value ) );
		return ( strlen( $value ) >= 6 && strlen( $value ) <= 30 ) ? $value : '';
	}

	/** The cart total in whole taka, so a very risky number can be asked to pay the whole order. */
	private static function cart_total() {
		if ( function_exists( 'WC' ) && WC()->cart ) {
			return (int) round( (float) WC()->cart->get_total( 'edit' ) );
		}
		return 0;
	}

	/** COD orders from a risky number start On hold until the shop confirms them on a call. */
	public function cod_status_for_risky( $status, $order = null ) {
		if ( 'yes' !== self::settings()['hold_risky'] || ! $order instanceof WC_Order ) {
			return $status;
		}
		$raw  = $order->get_meta( self::META_RISK );
		$data = is_string( $raw ) ? json_decode( $raw, true ) : null;
		if ( ! is_array( $data ) || ! in_array( isset( $data['riskLevel'] ) ? $data['riskLevel'] : '', array( 'high', 'blocked' ), true ) ) {
			return $status;
		}
		$order->add_order_note( __( 'SalesRescue: risky number. Kept On hold. Call the customer and confirm before shipping.', 'salesrescue-for-woocommerce' ) );
		return 'on-hold';
	}

	private static function advance_message( $data ) {
		$amount  = isset( $data['advanceRequired'] ) ? (int) $data['advanceRequired'] : 0;
		$full    = ! empty( $data['fullPrepay'] );
		$mode    = self::pay_label( $data );
		$numbers = array();
		if ( ! empty( $data['bkashNumber'] ) ) {
			$numbers[] = 'bKash: ' . $data['bkashNumber'];
		}
		if ( ! empty( $data['nagadNumber'] ) ) {
			$numbers[] = 'Nagad: ' . $data['nagadNumber'];
		}
		$numbers = implode( ', ', $numbers );
		if ( 'site' !== self::settings()['buyer_lang'] ) {
			// The reason comes from SalesRescue, so its wording can improve without a plugin update.
			$reason = ! empty( $data['advanceText'] ) ? (string) $data['advanceText'] : ( $full
				? sprintf( 'এই নম্বরে আগের অনেক পার্সেল ডেলিভারি নেওয়া হয়নি, তাই অর্ডারটি নিশ্চিত করতে পুরো ৳%d অগ্রিম নিচ্ছি।', $amount )
				: sprintf( 'এই নম্বরে আগের কিছু পার্সেল ডেলিভারি নেওয়া হয়নি, তাই অর্ডারটি নিশ্চিত করতে ডেলিভারি চার্জ ৳%d অগ্রিম নিচ্ছি। এই টাকা মোট দাম থেকে বাদ যাবে, বাকিটা পণ্য হাতে পেয়ে দেবেন।', $amount ) );
			$to = array();
			if ( ! empty( $data['bkashNumber'] ) ) {
				$to[] = 'bKash ' . $data['bkashNumber'];
			}
			if ( ! empty( $data['nagadNumber'] ) ) {
				$to[] = 'Nagad ' . $data['nagadNumber'];
			}
			return $reason . ' ' . sprintf( 'টাকা পাঠান (%1$s): %2$s। তারপর TrxID নিচের “অগ্রিম পেমেন্টের TrxID” ঘরে লিখে আবার অর্ডার করুন।', $mode, implode( ' বা ', $to ) );
		}
		if ( $full ) {
			return sprintf(
				/* translators: 1: amount in taka, 2: bKash/Nagad numbers, 3: app menu, Send Money or Payment */ __( 'To confirm this order, please pay the full ৳%1$d in advance (%2$s, %3$s). Then enter the TrxID in the “Advance payment TrxID” box below and place the order again.', 'salesrescue-for-woocommerce' ),
				$amount,
				$numbers,
				$mode
			);
		}
		return sprintf(
			/* translators: 1: amount in taka, 2: bKash/Nagad numbers, 3: app menu, Send Money or Payment */ __( 'To confirm this order, please send the delivery charge of ৳%1$d in advance (%2$s, %3$s). Then enter the TrxID in the “Advance payment TrxID” box below and place the order again.', 'salesrescue-for-woocommerce' ),
			$amount,
			$numbers,
			$mode
		);
	}

	/**
	 * The shared decision. Returns '' when the order may go ahead, or the message to show.
	 */
	private function decide( $phone, $payment_method, $state, $city, $address, $trx, $otp = '' ) {
		if ( ! self::on( 'risk' ) || '' === trim( (string) $phone ) ) {
			return '';
		}
		if ( 'yes' === self::settings()['risk_cod_only'] && 'cod' !== $payment_method ) {
			return '';
		}
		$data     = $this->risk_for( $phone, $state, $city, $address );
		$decision = isset( $data['decision'] ) ? $data['decision'] : 'allow';
		if ( 'block' === $decision && 'yes' === self::settings()['block'] ) {
			return self::bt(
				__( 'Sorry, we can’t take an online order from this number. Please contact us directly to order.', 'salesrescue-for-woocommerce' ),
				! empty( $data['message'] ) ? (string) $data['message'] : 'দুঃখিত, এই নম্বরে অনলাইনে অর্ডার নেওয়া যাচ্ছে না। অর্ডার করতে আমাদের সাথে সরাসরি যোগাযোগ করুন।'
			);
		}
		if ( 'advance' === $decision && 'yes' === self::settings()['advance'] && '' === self::clean_trx( $trx ) ) {
			if ( function_exists( 'WC' ) && WC()->session ) {
				WC()->session->set( 'salesrescue_need_advance', array( 'phone' => $phone, 'at' => time(), 'data' => $data ) );
			}
			return self::advance_message( $data );
		}
		if ( ! empty( $data['otpRequired'] ) && 'advance' !== $decision ) {
			return $this->otp_step( $phone, $otp );
		}
		return '';
	}

	/**
	 * A risky number confirms it is really the buyer's with a 6-digit SMS code (the shop turns this on
	 * in its SalesRescue panel). If SalesRescue can't be reached, the order goes ahead.
	 */
	private function otp_step( $phone, $otp ) {
		$session = function_exists( 'WC' ) && WC()->session ? WC()->session : null;
		$done    = $session ? $session->get( 'salesrescue_otp_ok' ) : null;
		if ( is_array( $done ) && isset( $done['phone'], $done['at'] ) && $done['phone'] === $phone && time() - (int) $done['at'] < 1800 ) {
			return '';
		}
		$code = preg_replace( '/\D/', '', (string) $otp );
		if ( '' === $code ) {
			$answer = self::api( 'otp', array( 'phone' => $phone ), 8 );
			if ( empty( $answer['ok'] ) ) {
				// A real refusal (too many codes, SMS failed) is shown; no answer at all lets the order through.
				return ( isset( $answer['http'], $answer['error'] ) && $answer['http'] >= 400 && $answer['http'] < 500 ) ? (string) $answer['error'] : '';
			}
			if ( $session ) {
				$session->set( 'salesrescue_need_otp', array( 'phone' => $phone, 'at' => time() ) );
			}
			return ! empty( $answer['sent'] )
				? self::bt( __( 'We sent a 6-digit code to your mobile by SMS. Enter it in the “SMS code” box below and place the order again.', 'salesrescue-for-woocommerce' ), 'আপনার মোবাইলে SMS-এ ৬ সংখ্যার একটা কোড পাঠিয়েছি। কোডটি নিচের “SMS কোড” ঘরে লিখে আবার অর্ডার করুন।' )
				: self::bt( __( 'A code was sent a moment ago. Check your SMS and enter the code in the “SMS code” box below.', 'salesrescue-for-woocommerce' ), 'কিছুক্ষণ আগে একটা কোড পাঠানো হয়েছে। SMS দেখে কোডটি নিচের “SMS কোড” ঘরে লিখুন।' );
		}
		$answer = self::api( 'otp', array( 'phone' => $phone, 'code' => $code ), 8 );
		if ( ! empty( $answer['ok'] ) ) {
			if ( $session ) {
				$session->set( 'salesrescue_otp_ok', array( 'phone' => $phone, 'at' => time() ) );
				$session->set( 'salesrescue_need_otp', null );
			}
			return '';
		}
		if ( isset( $answer['http'], $answer['error'] ) && $answer['http'] >= 400 && $answer['http'] < 500 ) {
			return (string) $answer['error'];
		}
		return '';
	}

	public function classic_checkout_validation( $data, $errors ) {
		if ( ! is_wp_error( $errors ) || $errors->has_errors() ) {
			return;
		}
		// phpcs:ignore WordPress.Security.NonceVerification.Missing -- WooCommerce verified the checkout nonce.
		$trx     = isset( $_POST[ self::FIELD ] ) ? sanitize_text_field( wp_unslash( $_POST[ self::FIELD ] ) ) : '';
		// phpcs:ignore WordPress.Security.NonceVerification.Missing -- WooCommerce verified the checkout nonce.
		$otp     = isset( $_POST[ self::OTP_FIELD ] ) ? sanitize_text_field( wp_unslash( $_POST[ self::OTP_FIELD ] ) ) : '';
		$message = $this->decide(
			isset( $data['billing_phone'] ) ? $data['billing_phone'] : '',
			isset( $data['payment_method'] ) ? $data['payment_method'] : '',
			isset( $data['billing_state'] ) ? $data['billing_state'] : '',
			isset( $data['billing_city'] ) ? $data['billing_city'] : '',
			trim( ( isset( $data['billing_address_1'] ) ? $data['billing_address_1'] : '' ) . ' ' . ( isset( $data['billing_address_2'] ) ? $data['billing_address_2'] : '' ) ),
			$trx,
			$otp
		);
		if ( '' !== $message ) {
			$errors->add( 'salesrescue', $message );
		}
	}

	/** The TrxID box, shown only after SalesRescue asked this customer for an advance. */
	public function render_advance_box() {
		if ( ! self::on( 'risk' ) || ! function_exists( 'WC' ) || ! WC()->session ) {
			return;
		}
		$this->render_otp_box();
		$need = WC()->session->get( 'salesrescue_need_advance' );
		if ( ! is_array( $need ) || time() - (int) $need['at'] > 1800 ) {
			return;
		}
		$data = $need['data'];
		// phpcs:ignore WordPress.Security.NonceVerification.Missing
		$value = isset( $_POST[ self::FIELD ] ) ? sanitize_text_field( wp_unslash( $_POST[ self::FIELD ] ) ) : '';
		?>
		<div class="salesrescue-advance" style="border:1px solid #f59e0b;background:#fffbeb;border-radius:8px;padding:12px 14px;margin:0 0 14px">
			<p style="margin:0 0 8px;font-weight:600"><?php echo esc_html( ! empty( $data['fullPrepay'] ) ? self::bt( __( 'Full amount in advance:', 'salesrescue-for-woocommerce' ), 'পুরো টাকা অগ্রিম:' ) : self::bt( __( 'Advance delivery charge:', 'salesrescue-for-woocommerce' ), 'ডেলিভারি চার্জ অগ্রিম:' ) ); ?> ৳<?php echo (int) $data['advanceRequired']; ?></p>
			<p style="margin:0 0 8px;font-size:14px">
				<?php if ( ! empty( $data['bkashNumber'] ) ) : ?>bKash: <strong><?php echo esc_html( $data['bkashNumber'] ); ?></strong><?php endif; ?>
				<?php if ( ! empty( $data['nagadNumber'] ) ) : ?> &nbsp; Nagad: <strong><?php echo esc_html( $data['nagadNumber'] ); ?></strong><?php endif; ?>
				(<?php echo esc_html( self::pay_label( $data ) ); ?>)
			</p>
			<label for="salesrescue_trx" style="display:block;font-size:14px;margin-bottom:4px"><?php echo esc_html( self::bt( __( 'Advance payment TrxID', 'salesrescue-for-woocommerce' ), 'অগ্রিম পেমেন্টের TrxID' ) ); ?> <abbr class="required" title="required">*</abbr></label>
			<input type="text" class="input-text" name="<?php echo esc_attr( self::FIELD ); ?>" id="salesrescue_trx" value="<?php echo esc_attr( $value ); ?>" placeholder="<?php echo esc_attr( self::bt( __( 'e.g. 9A7B6C5D4E', 'salesrescue-for-woocommerce' ), 'যেমন 9A7B6C5D4E' ) ); ?>" autocomplete="off" style="width:100%" />
		</div>
		<?php
	}

	/** The SMS code box, shown only after a code was sent to this customer. */
	private function render_otp_box() {
		$need = WC()->session->get( 'salesrescue_need_otp' );
		if ( ! is_array( $need ) || time() - (int) $need['at'] > 900 ) {
			return;
		}
		?>
		<div class="salesrescue-otp" style="border:1px solid #10b981;background:#ecfdf5;border-radius:8px;padding:12px 14px;margin:0 0 14px">
			<label for="salesrescue_otp" style="display:block;font-weight:600;margin-bottom:6px"><?php echo esc_html( self::bt( __( 'SMS code', 'salesrescue-for-woocommerce' ), 'SMS কোড' ) ); ?> <abbr class="required" title="required">*</abbr></label>
			<input type="text" class="input-text" name="<?php echo esc_attr( self::OTP_FIELD ); ?>" id="salesrescue_otp" inputmode="numeric" maxlength="6" autocomplete="one-time-code" placeholder="<?php echo esc_attr( self::bt( __( '6 digits', 'salesrescue-for-woocommerce' ), '৬ সংখ্যা' ) ); ?>" style="width:100%;letter-spacing:4px" />
			<p style="margin:6px 0 0;font-size:13px"><?php echo esc_html( self::bt( __( 'We sent this code to your mobile number to confirm the order is really yours.', 'salesrescue-for-woocommerce' ), 'অর্ডারটি সত্যিই আপনার কিনা নিশ্চিত হতে আপনার মোবাইল নম্বরে এই কোড পাঠানো হয়েছে।' ) ); ?></p>
		</div>
		<?php
	}

	public function classic_order_processed( $order_id, $posted_data, $order ) {
		if ( ! $order instanceof WC_Order ) {
			$order = wc_get_order( $order_id );
		}
		if ( ! $order ) {
			return;
		}
		// phpcs:ignore WordPress.Security.NonceVerification.Missing
		$trx = isset( $_POST[ self::FIELD ] ) ? self::clean_trx( sanitize_text_field( wp_unslash( $_POST[ self::FIELD ] ) ) ) : '';
		$this->attach_risk( $order, $trx );
	}

	/** Block checkout: an optional TrxID field the customer fills only when asked. */
	public function register_block_field() {
		if ( ! function_exists( 'woocommerce_register_additional_checkout_field' ) || ! self::on( 'risk' ) ) {
			return;
		}
		try {
			woocommerce_register_additional_checkout_field(
				array(
					'id'       => self::BLOCK_OTP,
					'label'    => self::bt( __( 'SMS code (only if asked)', 'salesrescue-for-woocommerce' ), 'SMS কোড (চাইলে তবেই দিন)' ),
					'location' => 'order',
					'type'     => 'text',
					'required' => false,
				)
			);
		} catch ( \Throwable $e ) {
			unset( $e );
		}
		if ( 'yes' !== self::settings()['advance'] ) {
			return;
		}
		try {
			woocommerce_register_additional_checkout_field(
				array(
					'id'       => self::BLOCK_FIELD,
					'label'    => self::bt( __( 'Advance payment TrxID (only if asked)', 'salesrescue-for-woocommerce' ), 'অগ্রিম পেমেন্টের TrxID (চাইলে তবেই দিন)' ),
					'location' => 'order',
					'type'     => 'text',
					'required' => false,
				)
			);
		} catch ( \Throwable $e ) {
			// Older WooCommerce: block checkout falls back to the error message only.
			unset( $e );
		}
	}

	public function block_checkout_validation( $order, $request ) {
		if ( ! $order instanceof WC_Order ) {
			return;
		}
		$trx = '';
		$add = is_object( $request ) && method_exists( $request, 'get_param' ) ? $request->get_param( 'additional_fields' ) : null;
		if ( is_array( $add ) && isset( $add[ self::BLOCK_FIELD ] ) ) {
			$trx = (string) $add[ self::BLOCK_FIELD ];
		}
		$otp = ( is_array( $add ) && isset( $add[ self::BLOCK_OTP ] ) ) ? (string) $add[ self::BLOCK_OTP ] : '';
		$payment = is_object( $request ) && method_exists( $request, 'get_param' ) ? (string) $request->get_param( 'payment_method' ) : $order->get_payment_method();
		$message = $this->decide(
			$order->get_billing_phone(),
			$payment ? $payment : $order->get_payment_method(),
			$order->get_billing_state(),
			$order->get_billing_city(),
			trim( $order->get_billing_address_1() . ' ' . $order->get_billing_address_2() ),
			$trx,
			$otp
		);
		if ( '' !== $message ) {
			if ( class_exists( '\Automattic\WooCommerce\StoreApi\Exceptions\RouteException' ) ) {
				throw new \Automattic\WooCommerce\StoreApi\Exceptions\RouteException( 'salesrescue_checkout', esc_html( $message ), 400 );
			}
			throw new \Exception( esc_html( $message ) );
		}
		$this->attach_risk( $order, self::clean_trx( $trx ), false );
	}

	/** Saves the risk answer on the order (meta + note) so it shows in the orders list. */
	private function attach_risk( WC_Order $order, $trx, $save = true ) {
		if ( ! function_exists( 'WC' ) || ! WC()->session ) {
			return;
		}
		$cached = WC()->session->get( self::SESSION_RISK );
		$data   = is_array( $cached ) && isset( $cached['data'] ) ? $cached['data'] : null;
		if ( $data && isset( $cached['phone'] ) && $cached['phone'] !== $order->get_billing_phone() ) {
			$data = null;
		}
		if ( $data && ! empty( $data['riskLevel'] ) ) {
			$order->update_meta_data( self::META_RISK, wp_json_encode( $data ) );
			$order->add_order_note( self::note_text( $data, $trx ) );
		}
		if ( '' !== $trx ) {
			$order->update_meta_data( self::META_TRX, $trx );
		}
		if ( $save ) {
			$order->save();
		}
		WC()->session->set( 'salesrescue_need_advance', null );
	}

	private static function level_text( $level ) {
		$map = array(
			'low'     => __( 'Low', 'salesrescue-for-woocommerce' ),
			'medium'  => __( 'Medium', 'salesrescue-for-woocommerce' ),
			'high'    => __( 'High', 'salesrescue-for-woocommerce' ),
			'blocked' => __( 'Blocked', 'salesrescue-for-woocommerce' ),
		);
		return isset( $map[ $level ] ) ? $map[ $level ] : $level;
	}

	private static function note_text( $data, $trx ) {
		$parts   = array( 'SalesRescue ' . __( 'risk: ', 'salesrescue-for-woocommerce' ) . self::level_text( $data['riskLevel'] ) );
		$courier = isset( $data['courier'] ) && is_array( $data['courier'] ) ? $data['courier'] : array();
		if ( isset( $courier['successRatio'] ) && null !== $courier['successRatio'] ) {
			$parts[] = sprintf( /* translators: 1: success percent, 2: total orders, 3: delivered, 4: cancelled */ __( 'Courier success %1$d%% (total %2$d, delivered %3$d, cancelled %4$d)', 'salesrescue-for-woocommerce' ), (int) $courier['successRatio'], (int) $courier['totalOrders'], (int) $courier['deliveredOrders'], (int) $courier['cancelledOrders'] );
		} elseif ( ! empty( $courier['label'] ) ) {
			$parts[] = (string) $courier['label'];
		}
		if ( ! empty( $data['duplicateWarning'] ) ) {
			$parts[] = __( 'Another order or attempt from this number in the last 30 minutes', 'salesrescue-for-woocommerce' );
		}
		if ( ! empty( $data['advanceRequired'] ) ) {
			$parts[] = __( 'Advance ৳', 'salesrescue-for-woocommerce' ) . (int) $data['advanceRequired'];
		}
		if ( '' !== $trx ) {
			$parts[] = 'TrxID: ' . $trx;
		}
		return implode( ' · ', $parts );
	}

	/* ------------------------------------------------------------------ 3. order sync */

	public function order_status_changed( $order_id, $from, $to, $order = null ) {
		if ( ! self::on( 'order_sync' ) ) {
			return;
		}
		if ( ! $order instanceof WC_Order ) {
			$order = wc_get_order( $order_id );
		}
		if ( ! $order || ! $order->get_billing_phone() ) {
			return;
		}
		$items = array();
		foreach ( $order->get_items() as $item ) {
			$items[] = $item->get_name() . ' × ' . $item->get_quantity();
			if ( count( $items ) >= 5 ) {
				break;
			}
		}
		$trx = (string) $order->get_meta( self::META_TRX );
		if ( '' === $trx && function_exists( 'wc_get_container' ) ) {
			$block_trx = $order->get_meta( '_wc_other/' . self::BLOCK_FIELD );
			$trx       = self::clean_trx( $block_trx );
		}
		self::api(
			'order',
			array(
				'orderId'       => (string) $order->get_order_number(),
				'status'        => (string) $to,
				'previous'      => (string) $from,
				'phone'         => $order->get_billing_phone(),
				'name'          => trim( $order->get_billing_first_name() . ' ' . $order->get_billing_last_name() ),
				'address'       => trim( $order->get_billing_address_1() . ' ' . $order->get_billing_address_2() ),
				'city'          => $order->get_billing_city(),
				'state'         => $order->get_billing_state(),
				'total'         => (string) $order->get_total(),
				'paymentMethod' => $order->get_payment_method(),
				'products'      => implode( ', ', $items ),
				'advanceTrxId'  => $trx,
				'leadId'        => (string) $order->get_meta( self::META_LEAD ),
			),
			5,
			false
		);
	}

	/**
	 * The shop fixed the buyer's name or address in WooCommerce (for example an incomplete address)
	 * without changing the status: send it so the SalesRescue order shows the same. Sent only when
	 * the name, phone or address really changed, and SalesRescue only updates an order it already has.
	 *
	 * @param int           $order_id Order ID.
	 * @param WC_Order|null $order    Order.
	 */
	public function order_edited( $order_id, $order = null ) {
		static $busy = false;
		if ( $busy || ! self::on( 'order_sync' ) ) {
			return;
		}
		if ( ! $order instanceof WC_Order ) {
			$order = wc_get_order( $order_id );
		}
		if ( ! $order || ! $order->get_billing_phone() || in_array( $order->get_status(), array( 'checkout-draft', 'auto-draft' ), true ) ) {
			return;
		}
		$name    = trim( $order->get_billing_first_name() . ' ' . $order->get_billing_last_name() );
		$address = trim( $order->get_billing_address_1() . ' ' . $order->get_billing_address_2() );
		$sig     = md5( implode( '|', array( $order->get_billing_phone(), $name, $address, $order->get_billing_city(), $order->get_billing_state() ) ) );
		$old     = (string) $order->get_meta( self::META_ADDR );
		if ( $sig === $old ) {
			return;
		}
		$busy = true;
		$order->update_meta_data( self::META_ADDR, $sig );
		$order->save_meta_data();
		$busy = false;
		if ( '' === $old && ! is_admin() ) {
			// First save of a new order at checkout: the order itself is reported separately.
			return;
		}
		self::api(
			'order',
			array(
				'orderId' => (string) $order->get_order_number(),
				'status'  => (string) $order->get_status(),
				'edit'    => true,
				'phone'   => $order->get_billing_phone(),
				'name'    => $name,
				'address' => $address,
				'city'    => $order->get_billing_city(),
				'state'   => $order->get_billing_state(),
				'leadId'  => (string) $order->get_meta( self::META_LEAD ),
			),
			5,
			false
		);
	}

	/* ------------------------------------------------------------------ 5. orders from confirmed leads */

	public function cron_schedule( $schedules ) {
		$schedules['salesrescue_5min'] = array(
			'interval' => 300,
			'display'  => 'Every 5 minutes (SalesRescue)',
		);
		return $schedules;
	}

	public function register_rest() {
		register_rest_route(
			'salesrescue/v1',
			'/order',
			array(
				'methods'             => 'POST',
				'callback'            => array( $this, 'rest_order' ),
				// Only SalesRescue's server can call this: each request must carry an HMAC signature made with this
				// shop's API key, which is kept in the site's options and never sent to visitors' browsers (see
				// ajax_capture). Requests without a valid, fresh signature are refused in rest_order().
				'permission_callback' => '__return_true',
			)
		);
	}

	/** SalesRescue pushes a confirmed lead here; only requests signed with this shop's API key count. */
	public function rest_order( WP_REST_Request $request ) {
		$key       = self::key();
		$timestamp = (int) $request->get_header( 'x_salesrescue_timestamp' );
		$signature = (string) $request->get_header( 'x_salesrescue_signature' );
		$body      = (string) $request->get_body();
		if ( '' === $key || ! $timestamp || abs( time() - $timestamp ) > 300 ) {
			return new WP_REST_Response( array( 'ok' => false, 'error' => 'expired' ), 401 );
		}
		if ( ! hash_equals( hash_hmac( 'sha256', $timestamp . '.' . $body, $key ), $signature ) ) {
			return new WP_REST_Response( array( 'ok' => false, 'error' => 'signature' ), 401 );
		}
		$job = json_decode( $body, true );
		if ( ! is_array( $job ) ) {
			return new WP_REST_Response( array( 'ok' => false, 'error' => 'json' ), 400 );
		}
		$result = self::create_order_from_job( $job );
		if ( is_wp_error( $result ) ) {
			return new WP_REST_Response( array( 'ok' => false, 'error' => $result->get_error_message() ), 422 );
		}
		return new WP_REST_Response( array_merge( array( 'ok' => true ), $result ), 200 );
	}

	/**
	 * Every 5 minutes, when the shop turned on stock sync in SalesRescue: orders from Facebook,
	 * Messenger or typed in that were booked take their products out of WooCommerce stock, and
	 * returned parcels put them back. The product list (stock-managed products only) is sent first,
	 * then at most every hour.
	 */
	public function sync_stock() {
		if ( '' === self::key() || ! function_exists( 'wc_get_products' ) || ! function_exists( 'wc_update_product_stock' ) ) {
			return;
		}
		$answer = self::api( 'stock-moves', array( 'ack' => array() ), 15 );
		if ( empty( $answer['ok'] ) ) {
			return;
		}
		// The product list goes every hour while syncing, every 6 hours before (so the panel can show it).
		$last  = (int) get_option( 'salesrescue_stock_catalog_at', 0 );
		$every = empty( $answer['enabled'] ) ? 6 * HOUR_IN_SECONDS : HOUR_IN_SECONDS;
		if ( time() - $last > $every ) {
			$sent = self::api( 'stock', array( 'products' => self::stock_catalog() ), 30 );
			if ( ! empty( $sent['ok'] ) ) {
				update_option( 'salesrescue_stock_catalog_at', time(), false );
				$answer = self::api( 'stock-moves', array( 'ack' => array() ), 15 );
			}
		}
		if ( empty( $answer['enabled'] ) ) {
			return;
		}
		for ( $round = 0; $round < 4 && ! empty( $answer['ok'] ) && ! empty( $answer['moves'] ) && is_array( $answer['moves'] ); $round++ ) {
			$ack = array();
			foreach ( $answer['moves'] as $move ) {
				$ack[] = self::apply_stock_move( is_array( $move ) ? $move : array() );
			}
			$answer = self::api( 'stock-moves', array( 'ack' => $ack ), 15 );
		}
	}

	/** Products whose stock WooCommerce manages, one entry per stock (a variation managed by its parent counts once). */
	private static function stock_catalog() {
		$out  = array();
		$seen = array();
		$ids  = wc_get_products(
			array(
				'limit'  => 3000,
				'status' => array( 'publish', 'private' ),
				'return' => 'ids',
			)
		);
		foreach ( $ids as $id ) {
			$product = wc_get_product( $id );
			if ( ! $product ) {
				continue;
			}
			$list = array( $product );
			if ( $product->is_type( 'variable' ) ) {
				foreach ( $product->get_children() as $child_id ) {
					$child = wc_get_product( $child_id );
					if ( $child ) {
						$list[] = $child;
					}
				}
			}
			foreach ( $list as $item ) {
				if ( ! $item->managing_stock() ) {
					continue;
				}
				$stock_id = (int) $item->get_stock_managed_by_id();
				if ( isset( $seen[ $stock_id ] ) ) {
					continue;
				}
				$seen[ $stock_id ] = true;
				$owner             = $stock_id === $item->get_id() ? $item : wc_get_product( $stock_id );
				if ( ! $owner ) {
					continue;
				}
				$out[] = array(
					'id'    => (string) $stock_id,
					'name'  => wp_strip_all_tags( $owner->get_name() ),
					'sku'   => (string) $owner->get_sku(),
					'stock' => (int) $owner->get_stock_quantity(),
				);
				if ( count( $out ) >= 3000 ) {
					return $out;
				}
			}
		}
		return $out;
	}

	/** One stock change from SalesRescue: negative qty takes out of stock, positive puts back. */
	private static function apply_stock_move( array $move ) {
		$id      = isset( $move['id'] ) ? (string) $move['id'] : '';
		$qty     = isset( $move['qty'] ) ? (int) $move['qty'] : 0;
		$product = isset( $move['productId'] ) ? wc_get_product( (int) $move['productId'] ) : null;
		if ( ! $product ) {
			return array( 'id' => $id, 'ok' => false, 'error' => 'Product not found in WooCommerce.' );
		}
		if ( ! $product->managing_stock() ) {
			return array( 'id' => $id, 'ok' => false, 'error' => 'Stock is not managed for this product.' );
		}
		if ( 0 === $qty ) {
			return array( 'id' => $id, 'ok' => true, 'stock' => (int) $product->get_stock_quantity() );
		}
		$new = wc_update_product_stock( $product, abs( $qty ), $qty < 0 ? 'decrease' : 'increase' );
		if ( false === $new || null === $new ) {
			return array( 'id' => $id, 'ok' => false, 'error' => 'WooCommerce did not change the stock.' );
		}
		return array( 'id' => $id, 'ok' => true, 'stock' => (int) $new );
	}

	/** Every 5 minutes: orders the push could not deliver (site was busy, firewall, etc.). */
	public function pull_orders() {
		if ( '' === self::key() || ! function_exists( 'wc_create_order' ) ) {
			return;
		}
		$data = self::api( 'pending-orders', array(), 10 );
		if ( empty( $data['ok'] ) || empty( $data['jobs'] ) || ! is_array( $data['jobs'] ) ) {
			return;
		}
		foreach ( $data['jobs'] as $job ) {
			if ( ! is_array( $job ) ) {
				continue;
			}
			$result = self::create_order_from_job( $job );
			$report = is_wp_error( $result )
				? array( 'leadId' => (string) ( $job['leadId'] ?? '' ), 'error' => $result->get_error_message() )
				: array_merge( array( 'leadId' => (string) ( $job['leadId'] ?? '' ) ), $result );
			self::api( 'order-created', $report, 8 );
		}
	}

	/**
	 * Creates the WooCommerce order for a confirmed lead, once: a second call for the same lead
	 * returns the order made the first time.
	 *
	 * @return array|WP_Error ['orderId' => int, 'orderNumber' => string]
	 */
	public static function create_order_from_job( array $job ) {
		$lead = isset( $job['leadId'] ) ? (string) $job['leadId'] : '';
		if ( ! preg_match( '/^[0-9a-f-]{36}$/i', $lead ) ) {
			return new WP_Error( 'salesrescue_lead', 'Missing lead.' );
		}
		$existing = wc_get_orders(
			array(
				'limit'      => 1,
				'return'     => 'ids',
				'status'     => array_keys( wc_get_order_statuses() ),
				'meta_key'   => self::META_LEAD, // phpcs:ignore WordPress.DB.SlowDBQuery
				'meta_value' => $lead, // phpcs:ignore WordPress.DB.SlowDBQuery
			)
		);
		if ( ! empty( $existing ) ) {
			$order = wc_get_order( $existing[0] );
			return array( 'orderId' => $order->get_id(), 'orderNumber' => (string) $order->get_order_number() );
		}
		$items = isset( $job['items'] ) && is_array( $job['items'] ) ? $job['items'] : array();
		if ( ! $items ) {
			return new WP_Error( 'salesrescue_items', __( 'No products in this lead.', 'salesrescue-for-woocommerce' ) );
		}
		$products = array();
		foreach ( $items as $item ) {
			$id      = ! empty( $item['variationId'] ) ? (int) $item['variationId'] : (int) ( $item['productId'] ?? 0 );
			$product = $id ? wc_get_product( $id ) : null;
			if ( ! $product || 'trash' === $product->get_status() ) {
				return new WP_Error(
					'salesrescue_product',
					sprintf( /* translators: %s: product name */ __( 'Product "%s" no longer exists in the shop.', 'salesrescue-for-woocommerce' ), sanitize_text_field( $item['name'] ?? '#' . $id ) )
				);
			}
			$qty   = max( 1, min( 999, (int) ( $item['qty'] ?? 1 ) ) );
			$price = ! empty( $job['itemPrices'] ) && isset( $item['price'] ) ? (float) $item['price'] : 0;
			$products[] = array( $product, $qty, $price );
		}

		$order = wc_create_order( array( 'created_via' => 'salesrescue' ) );
		if ( is_wp_error( $order ) ) {
			return $order;
		}
		foreach ( $products as $line ) {
			// Landing page orders keep the page's own (offer) price; other orders use the shop's price.
			if ( $line[2] > 0 ) {
				$order->add_product( $line[0], $line[1], array( 'subtotal' => $line[2] * $line[1], 'total' => $line[2] * $line[1] ) );
			} else {
				$order->add_product( $line[0], $line[1] );
			}
		}
		$name  = trim( sanitize_text_field( $job['name'] ?? '' ) );
		$parts = preg_split( '/\s+/u', $name, 2 );
		$addr  = sanitize_text_field( $job['address'] ?? '' );
		$city  = sanitize_text_field( $job['district'] ?? '' );
		$state = ! empty( $job['isDhaka'] ) ? 'BD-13' : '';
		foreach ( array( 'billing', 'shipping' ) as $type ) {
			$order->{"set_{$type}_first_name"}( $parts[0] ?? '' );
			$order->{"set_{$type}_last_name"}( $parts[1] ?? '' );
			$order->{"set_{$type}_address_1"}( $addr );
			$order->{"set_{$type}_city"}( $city );
			$order->{"set_{$type}_state"}( $state );
			$order->{"set_{$type}_country"}( 'BD' );
		}
		$order->set_billing_phone( sanitize_text_field( $job['phone'] ?? '' ) );

		$shipping = isset( $job['shipping'] ) ? (float) $job['shipping'] : 0;
		if ( $shipping > 0 ) {
			$ship = new WC_Order_Item_Shipping();
			$ship->set_method_title( __( 'Delivery charge', 'salesrescue-for-woocommerce' ) );
			$ship->set_total( $shipping );
			$order->add_item( $ship );
		}
		$advance = isset( $job['advancePaid'] ) ? (float) $job['advancePaid'] : 0;
		$trx     = self::clean_trx( $job['advanceTrxId'] ?? '' );
		if ( $advance > 0 ) {
			$fee = new WC_Order_Item_Fee();
			$fee->set_name( __( 'Advance paid', 'salesrescue-for-woocommerce' ) . ( $trx ? ' (TrxID ' . $trx . ')' : '' ) );
			$fee->set_tax_status( 'none' );
			$fee->set_amount( -$advance );
			$fee->set_total( -$advance );
			$order->add_item( $fee );
		}
		$gateways = WC()->payment_gateways() ? WC()->payment_gateways()->payment_gateways() : array();
		$order->set_payment_method( 'cod' );
		$order->set_payment_method_title( isset( $gateways['cod'] ) ? $gateways['cod']->get_title() : 'Cash on delivery' );
		$order->update_meta_data( self::META_LEAD, $lead );
		if ( $trx ) {
			$order->update_meta_data( self::META_TRX, $trx );
		}
		$order->calculate_totals( false );
		$order->save();

		$note = isset( $job['callConfirmed'] ) && ! $job['callConfirmed']
			? __( 'SalesRescue: order placed on a SalesRescue landing page.', 'salesrescue-for-woocommerce' )
			: __( 'SalesRescue: customer confirmed this order on a call.', 'salesrescue-for-woocommerce' );
		if ( ! empty( $job['note'] ) ) {
			$note .= ' ' . __( 'Note: ', 'salesrescue-for-woocommerce' ) . sanitize_text_field( $job['note'] );
		}
		$order->update_status( 'processing', $note );
		return array( 'orderId' => $order->get_id(), 'orderNumber' => (string) $order->get_order_number() );
	}

	/* ------------------------------------------------------------------ 4. orders list column */

	public function add_column( $columns ) {
		$out = array();
		foreach ( $columns as $key => $label ) {
			$out[ $key ] = $label;
			if ( 'order_status' === $key ) {
				$out['salesrescue'] = 'SalesRescue';
			}
		}
		if ( ! isset( $out['salesrescue'] ) ) {
			$out['salesrescue'] = 'SalesRescue';
		}
		return $out;
	}

	public function render_column_legacy( $column, $post_id ) {
		if ( 'salesrescue' === $column ) {
			$this->render_badge( wc_get_order( $post_id ) );
		}
	}

	public function render_column_hpos( $column, $order ) {
		if ( 'salesrescue' === $column ) {
			$this->render_badge( $order instanceof WC_Order ? $order : wc_get_order( $order ) );
		}
	}

	private function render_badge( $order ) {
		if ( ! $order ) {
			return;
		}
		echo '<div class="sr-live" data-order="' . esc_attr( $order->get_order_number() ) . '">';
		$this->render_saved_badge( $order );
		echo '</div>';
	}

	/** What was saved on the order at checkout; shown until the live view arrives. */
	private function render_saved_badge( $order ) {
		$raw  = $order->get_meta( self::META_RISK );
		$data = $raw ? json_decode( (string) $raw, true ) : null;
		if ( ! is_array( $data ) || empty( $data['riskLevel'] ) ) {
			echo '<span class="sr-badge sr-none">—</span>';
			return;
		}
		$level = in_array( $data['riskLevel'], array( 'low', 'medium', 'high' ), true ) ? $data['riskLevel'] : 'high';
		echo '<span class="sr-badge sr-' . esc_attr( $level ) . '">' . esc_html( __( 'Risk ', 'salesrescue-for-woocommerce' ) . self::level_text( $data['riskLevel'] ) ) . '</span>';
		$courier = isset( $data['courier'] ) && is_array( $data['courier'] ) ? $data['courier'] : array();
		if ( isset( $courier['successRatio'] ) && null !== $courier['successRatio'] ) {
			echo '<span class="sr-sub">' . esc_html( sprintf( /* translators: 1: success percent, 2: number of orders */ __( 'Success %1$d%% · %2$d orders', 'salesrescue-for-woocommerce' ), (int) $courier['successRatio'], (int) $courier['totalOrders'] ) ) . '</span>';
		}
		$trx = (string) $order->get_meta( self::META_TRX );
		if ( '' !== $trx ) {
			echo '<span class="sr-sub">TrxID: ' . esc_html( $trx ) . '</span>';
		}
	}

	/** True on the WooCommerce orders list (legacy posts screen or HPOS). */
	private static function on_orders_screen() {
		$screen = function_exists( 'get_current_screen' ) ? get_current_screen() : null;
		return $screen && in_array( $screen->id, array( 'edit-shop_order', 'woocommerce_page_wc-orders' ), true )
			&& ( 'woocommerce_page_wc-orders' !== $screen->id || empty( $_GET['action'] ) ); // phpcs:ignore WordPress.Security.NonceVerification.Recommended
	}

	/** After the list loads, ask SalesRescue for the current state of the orders on screen. */
	public function live_column_script() {
		if ( '' === self::key() || ! self::on_orders_screen() ) {
			return;
		}
		$config = array(
			'url'   => admin_url( 'admin-ajax.php' ),
			'nonce' => wp_create_nonce( 'salesrescue_live' ),
		);
		$js     = 'window.SalesRescueLive=' . wp_json_encode( $config ) . ';'
			. '(function(){function run(){var c=window.SalesRescueLive;var els=document.querySelectorAll(".sr-live[data-order]");if(!els.length)return;'
			. 'var body=new URLSearchParams();body.append("action","salesrescue_live");body.append("nonce",c.nonce);'
			. 'els.forEach(function(e){body.append("ids[]",e.getAttribute("data-order"));});'
			. 'fetch(c.url,{method:"POST",credentials:"same-origin",body:body}).then(function(r){return r.json();}).then(function(res){if(!res||!res.success)return;var map=res.data||{};'
			. 'els.forEach(function(e){var html=map[e.getAttribute("data-order")];if(html)e.innerHTML=html;});}).catch(function(){});}'
			. 'if(document.readyState==="loading"){document.addEventListener("DOMContentLoaded",run);}else{run();}})();';
		wp_register_script( 'salesrescue-live', false, array(), SRFW_VERSION, true );
		wp_enqueue_script( 'salesrescue-live' );
		wp_add_inline_script( 'salesrescue-live', $js );
	}

	public function live_column_ajax() {
		if ( ! current_user_can( 'edit_shop_orders' ) && ! current_user_can( 'manage_woocommerce' ) ) {
			wp_send_json_error( null, 403 );
		}
		check_ajax_referer( 'salesrescue_live', 'nonce' );
		$ids = isset( $_POST['ids'] ) && is_array( $_POST['ids'] ) ? array_slice( array_map( 'sanitize_text_field', wp_unslash( $_POST['ids'] ) ), 0, 100 ) : array();
		if ( ! $ids ) {
			wp_send_json_success( array() );
		}
		$result = self::api( 'orders', array( 'orderIds' => array_values( $ids ) ), 6 );
		if ( empty( $result['ok'] ) || ! isset( $result['orders'] ) || ! is_array( $result['orders'] ) ) {
			wp_send_json_success( array() );
		}
		$out = array();
		foreach ( $result['orders'] as $id => $row ) {
			if ( is_array( $row ) ) {
				$out[ (string) $id ] = self::live_badge_html( $row );
			}
		}
		wp_send_json_success( $out );
	}

	/** The badge built from SalesRescue's current view of the order. */
	private static function live_badge_html( $row ) {
		$cancelled = in_array( (string) ( $row['externalStatus'] ?? '' ), array( 'cancelled', 'refunded', 'failed', 'trash' ), true );
		$call      = (string) ( $row['callStatus'] ?? '' );
		$level     = (string) ( $row['riskLevel'] ?? '' );
		if ( 'blocked' === ( $row['status'] ?? '' ) || 'blocked' === $level ) {
			$html = '<span class="sr-badge sr-high">' . esc_html( __( 'Blocked', 'salesrescue-for-woocommerce' ) ) . '</span>';
		} elseif ( 'fake' === $call ) {
			$html = '<span class="sr-badge sr-high">' . esc_html( __( 'Marked fake', 'salesrescue-for-woocommerce' ) ) . '</span>';
		} elseif ( 'confirmed' === $call ) {
			$html = '<span class="sr-badge sr-low">' . esc_html( __( 'Confirmed', 'salesrescue-for-woocommerce' ) ) . '</span>';
		} elseif ( in_array( $level, array( 'low', 'medium', 'high' ), true ) ) {
			$html = '<span class="sr-badge sr-' . esc_attr( $level ) . '">' . esc_html( __( 'Risk ', 'salesrescue-for-woocommerce' ) . self::level_text( $level ) ) . '</span>';
		} else {
			$html = '<span class="sr-badge sr-none">—</span>';
		}
		if ( isset( $row['successRatio'] ) && null !== $row['successRatio'] ) {
			$html .= '<span class="sr-sub">' . esc_html( sprintf( /* translators: 1: success percent, 2: number of orders */ __( 'Success %1$d%% · %2$d orders', 'salesrescue-for-woocommerce' ), (int) $row['successRatio'], (int) ( $row['totalOrders'] ?? 0 ) ) ) . '</span>';
		}
		if ( ! empty( $row['advanceTrxId'] ) ) {
			$html .= '<span class="sr-sub">TrxID: ' . esc_html( (string) $row['advanceTrxId'] ) . '</span>';
		}
		if ( $cancelled ) {
			$html .= '<span class="sr-sub">' . esc_html( __( 'Order cancelled', 'salesrescue-for-woocommerce' ) ) . '</span>';
		}
		return $html;
	}
}

/**
 * The earlier download from salesrescue.com ("SalesRescue WooCommerce", class SalesRescue_WC) uses the
 * same settings. If it is still active, this copy stays idle and asks the shop to turn the old one off,
 * so a checkout is never checked twice.
 */
add_action(
	'plugins_loaded',
	function () {
		if ( class_exists( 'SalesRescue_WC' ) ) {
			add_action(
				'admin_notices',
				function () {
					$screen = function_exists( 'get_current_screen' ) ? get_current_screen() : null;
					if ( ! current_user_can( 'activate_plugins' ) || ! $screen || ! in_array( $screen->id, array( 'dashboard', 'plugins' ), true ) ) {
						return;
					}
					echo '<div class="notice notice-warning"><p>' . esc_html__( 'SalesRescue: the old SalesRescue plugin is still active. Deactivate and delete it from Plugins. Your settings and API key stay as they are.', 'salesrescue-for-woocommerce' ) . '</p></div>';
				}
			);
			return;
		}
		SalesRescue_For_WooCommerce::instance();
	},
	1
);

/** After a checkout error, refresh the order review so the TrxID box appears right away. */
add_action(
	'wp_enqueue_scripts',
	function () {
		if ( function_exists( 'is_checkout' ) && is_checkout() && wp_script_is( 'wc-checkout', 'registered' ) ) {
			wp_add_inline_script(
				'wc-checkout',
				'jQuery(function($){$(document.body).on("checkout_error",function(){if(!$("#salesrescue_trx").length&&!$("#salesrescue_otp").length){$(document.body).trigger("update_checkout");}});});'
			);
		}
	},
	30
);

/**
 * The older download deletes the shared settings when it is removed. Keep them:
 * save a copy just before its uninstall runs and put it back once it is gone.
 */
add_action(
	'pre_uninstall_plugin',
	function ( $plugin ) {
		if ( 'salesrescue-woocommerce/salesrescue-woocommerce.php' !== $plugin ) {
			return;
		}
		$GLOBALS['srfw_kept_options'] = array(
			'salesrescue_settings' => get_option( 'salesrescue_settings', null ),
			'salesrescue_status'   => get_option( 'salesrescue_status', null ),
		);
	}
);
add_action(
	'deleted_plugin',
	function ( $plugin ) {
		if ( 'salesrescue-woocommerce/salesrescue-woocommerce.php' !== $plugin || empty( $GLOBALS['srfw_kept_options'] ) ) {
			return;
		}
		foreach ( $GLOBALS['srfw_kept_options'] as $name => $value ) {
			if ( null !== $value ) {
				update_option( $name, $value );
			}
		}
		unset( $GLOBALS['srfw_kept_options'] );
	}
);

register_activation_hook(
	__FILE__,
	function () {
		// Turn off the older download of SalesRescue, which this plugin replaces.
		$old = 'salesrescue-woocommerce/salesrescue-woocommerce.php';
		if ( function_exists( 'is_plugin_active' ) && is_plugin_active( $old ) ) {
			deactivate_plugins( $old, true );
		}
	}
);

register_deactivation_hook(
	__FILE__,
	function () {
		wp_clear_scheduled_hook( 'salesrescue_pull_orders' );
	}
);
