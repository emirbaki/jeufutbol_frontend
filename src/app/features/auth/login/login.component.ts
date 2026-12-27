import { Component, signal, OnInit, Inject, PLATFORM_ID, ChangeDetectionStrategy } from '@angular/core';
import { isPlatformBrowser, NgOptimizedImage } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink, ActivatedRoute } from '@angular/router';
import { handOffToken, takeHandedOffToken } from '../../../core/auth/login-handoff';
import { AuthService } from '../../../core/auth/auth.service';
import { SubscriptionService } from '../../../services/subscription.service';
import { ConfigService } from '../../../core/services/config.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, RouterLink, NgOptimizedImage],
  templateUrl: './login.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class LoginComponent implements OnInit {
  email = signal('');
  password = signal('');
  loading = signal(false);
  error = signal('');

  constructor(
    private authService: AuthService,
    private router: Router,
    private route: ActivatedRoute,
    private subscriptionService: SubscriptionService,
    private configService: ConfigService,
    @Inject(PLATFORM_ID) private platformId: Object
  ) { }

  ngOnInit() {
    // The login page of the main domain sends the user here with a token
    const token = isPlatformBrowser(this.platformId) ? takeHandedOffToken() : null;
    const pendingPlan = this.route.snapshot.queryParams['pending_plan'];

    if (token) {
      this.authService.saveToken(token);

      // Save pending plan if present
      if (pendingPlan) {
        localStorage.setItem('pending_checkout_plan', pendingPlan);
      }

      // Check for pending checkout
      this.checkPendingCheckout();
    }
  }

  private async checkPendingCheckout(user?: any) {
    if (!isPlatformBrowser(this.platformId)) return;

    // If we have a user object, check if they already have a valid subscription
    // If we have a user object, check if they already have a valid subscription
    if (user && user.tenant && user.tenant.subscription) {
      const isGrandfathered = user.tenant.subscription.isGrandfathered;
      const status = user.tenant.subscription.status;
      const isActive = status === 'active' || status === 'on_trial';

      if (isGrandfathered || isActive) {
        // User already has access, remove pending plan and do nothing (navigate to dashboard)
        localStorage.removeItem('pending_checkout_plan');
        this.router.navigate(['/dashboard']);
        return;
      }
    }

    const pendingPlan = localStorage.getItem('pending_checkout_plan');
    if (pendingPlan && (pendingPlan === 'pro_monthly' || pendingPlan === 'pro_yearly') && this.configService.isPaymentEnabled) {
      this.loading.set(true);
      this.subscriptionService.createCheckout(pendingPlan).subscribe({
        next: (url) => {
          localStorage.removeItem('pending_checkout_plan');
          window.location.href = url;
        },
        error: (err) => {
          console.error('Checkout redirect failed', err);
          this.router.navigate(['/dashboard']);
        }
      });
    } else {
      if (pendingPlan) {
        localStorage.removeItem('pending_checkout_plan');
      }
      this.router.navigate(['/dashboard']);
    }
  }

  async onSubmit() {
    if (!this.email() || !this.password()) {
      this.error.set('Please fill in all fields');
      return;
    }

    this.loading.set(true);
    this.error.set('');

    try {
      const user = await this.authService.login(this.email(), this.password());

      // Check for tenant subdomain redirect
      if (user?.tenant?.subdomain && isPlatformBrowser(this.platformId)) {
        const currentHost = window.location.hostname;
        const tenantSubdomain = user.tenant.subdomain;
        const protocol = window.location.protocol;
        const port = window.location.port ? `:${window.location.port}` : '';

        const isLocal = currentHost.includes('localhost');
        const mainDomain = isLocal ? 'localhost' : 'jeufutbol.com.tr';
        const expectedHost = `${tenantSubdomain}.${mainDomain}`;

        // If we are NOT already on the tenant subdomain
        if (currentHost !== expectedHost) {
          const handoff = handOffToken(this.authService.getToken()!);

          // Check for pending checkout to pass to subdomain
          const pendingPlan = localStorage.getItem('pending_checkout_plan');
          let redirectUrl = `${protocol}//${expectedHost}${port}/auth/login`;

          if (pendingPlan) {
            redirectUrl += `?pending_plan=${encodeURIComponent(pendingPlan)}`;
          }
          redirectUrl += handoff;

          // Redirect to subdomain with token and pending plan
          window.location.href = redirectUrl;
          return;
        }
      }

      this.checkPendingCheckout(user);
    } catch (error: any) {
      this.error.set(error.message || 'Login failed. Please try again.');
      this.loading.set(false);
    }
    // loading set to false handled in checkPendingCheckout or error block
  }
}