<script setup lang="ts">
// Zentrale UI-Texte für die Navigationslabels
import labels from '@/presentation/locales/en.json'

</script>

<template>
  <!-- Wiederverwendbare untere Navigation für die wichtigsten App-Bereiche -->
  <nav class="bottom-nav">
    <!--v-slot="{ navigate, isActive, isExactActive }">-->
    <router-link to="/analytics" custom v-slot="{navigate, isActive}">
      <button
        type="button"
        :class="{'active': isActive}"
        @click="navigate"
      >
        <span class="nav-icon">⌁</span>
        <span>{{ labels.navigation.analytics }}</span>
      </button>
    </router-link>
    
    <router-link to="/" custom v-slot="{navigate, isActive}">
      <button
        type="button"
        :class="{'active': isActive}"
        @click="navigate"
      >
      <span class="nav-icon">⌂</span>
      <span>{{ labels.navigation.home }}</span>
      </button>
    </router-link>
  </nav>
</template>

<style scoped>
/* Fixierte Navigation am unteren Bildschirmrand */
.bottom-nav {
  position: fixed;
  left: 50%;
  bottom: 16px;
  transform: translateX(-50%);
  width: calc(100% - 48px);
  max-width: 360px;
  display: flex;
  justify-content: space-around;
  align-items: center;
  padding: 14px 0;
  background: #ddd5ff;
  border-radius: 40px;
}

.bottom-nav button {
    border: none;
    background: transparent;
    color: #555555;
    font-weight: 700;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    cursor: pointer;
}

/*https://router.vuejs.org/guide/essentials/active-links.html-->*/
/* Hervorhebung des aktuell aktiven Tabs */
.bottom-nav button.active {
    color: #7437d8;
}

.bottom-nav button.active .nav-icon {
    transform: scale(1.15);
}

.nav-icon {
  font-size: 24px;
  line-height: 1;
}
</style>
