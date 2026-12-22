const {defineConfig}=require('@playwright/test');
module.exports=defineConfig({testMatch:'player.browser.spec.cjs',workers:1,
 use:{baseURL:'http://127.0.0.1:8098',viewport:{width:390,height:844},
  launchOptions:{executablePath:'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'},
  serviceWorkers:'block'},
 webServer:{command:'node server.cjs',url:'http://127.0.0.1:8098',env:{PORT:'8098'},reuseExistingServer:false}});
