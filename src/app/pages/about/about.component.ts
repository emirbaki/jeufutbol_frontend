import { Component, ChangeDetectionStrategy } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-about',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="min-h-screen bg-white font-sans text-gray-900">
      <!-- Hero Section -->
      <section class="relative py-24 bg-gray-900 overflow-hidden">
        <div class="absolute inset-0 bg-linear-to-br from-gray-900 to-gray-800"></div>
        <div class="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h1 class="text-4xl md:text-6xl font-extrabold text-white mb-6 tracking-tight">
            We Are <span class="text-transparent bg-clip-text bg-linear-to-r from-first-custom to-third-custom">Jeufutbol</span>
          </h1>
          <p class="text-xl md:text-2xl text-gray-300 max-w-3xl mx-auto leading-relaxed">
            Empowering football creators and clubs to dominate the digital pitch.
          </p>
        </div>
      </section>

      <!-- Mission Section -->
      <section class="py-24">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div class="grid md:grid-cols-2 gap-16 items-start">
            <div>
              <h2 class="text-3xl font-bold text-gray-900 mb-6">Our Mission</h2>
              <p class="text-lg text-gray-600 mb-6">
                Football is more than just a game; it's a global conversation that never sleeps. At Jeufutbol, we provide the tools for creators, clubs, and brands to lead that conversation.
              </p>
              <p class="text-lg text-gray-600">
                We believe in the power of data-driven storytelling. Our platform integrates seamless publishing with powerful analytics, giving you the tactical advantage you need to grow your fanbase.
              </p>
            </div>
            <div>
              <h2 class="text-3xl font-bold text-gray-900 mb-6">What We Make</h2>
              <h3 class="text-xl font-bold text-gray-900 mb-2">Jeufutbol</h3>
              <p class="text-lg text-gray-600 mb-6">
                Our platform for football content. You write a post once, plan it in a calendar, publish it to X, Instagram, Facebook and TikTok, and read the results in one place.
              </p>
              <h3 class="text-xl font-bold text-gray-900 mb-2">Slot101</h3>
              <p class="text-lg text-gray-600">
                Our game, and a side project of the same team. It adds a slot machine and surprise cards to the Turkish tile game 101 okey.
                <a routerLink="/slot101" class="text-first-custom font-semibold underline underline-offset-4">Read the rules</a>
              </p>
            </div>
          </div>
        </div>
      </section>

      <!-- Team Section -->
      <section class="py-20 bg-gray-50 border-t border-gray-200">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div class="mb-10">
            <h2 class="text-3xl font-bold text-gray-900 mb-4">Meet the Team</h2>
            <p class="text-xl text-gray-600">The people behind Jeufutbol.</p>
          </div>
          
          <div class="grid sm:grid-cols-2 gap-8 max-w-2xl">
            <div>
              <h3 class="text-xl font-bold text-gray-900">Yaşar Türkan</h3>
              <p class="text-first-custom font-medium">CEO & Founder</p>
            </div>

            <div>
              <h3 class="text-xl font-bold text-gray-900">Emir Baki Demirci</h3>
              <p class="text-first-custom font-medium">CTO & Co-Founder</p>
            </div>
          </div>
          <p class="mt-10 text-lg text-gray-600">
            Questions? Write to <a href="mailto:jeufutbol@gmail.com" class="text-first-custom font-semibold underline underline-offset-4">jeufutbol&#64;gmail.com</a>.
          </p>
        </div>
      </section>
    </div>
  `
})
export class AboutComponent { }
