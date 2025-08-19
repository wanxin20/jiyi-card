import {
	createSSRApp
} from "vue";
import App from "./App.vue";
import './style.css'
import share from "./utils/share";
export function createApp() {
	const app = createSSRApp(App);
  app.mixin(share)
	return {
		app,
	};
}
