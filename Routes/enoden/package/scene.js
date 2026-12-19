export function mount(THREE, geometryUtils, base, scene, context) {
var authored = (function(exports, three) {
	Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
	// \0rolldown/runtime.js
	var __create = Object.create;
	var __defProp = Object.defineProperty;
	var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
	var __getOwnPropNames = Object.getOwnPropertyNames;
	var __getProtoOf = Object.getPrototypeOf;
	var __hasOwnProp = Object.prototype.hasOwnProperty;
	var __copyProps = (to, from, except, desc) => {
		if (from && typeof from === "object" || typeof from === "function") {
			for (let key of __getOwnPropNames(from)) if (!__hasOwnProp.call(to, key) && key !== except) {
				desc = __getOwnPropDesc(from, key);
				__defProp(to, key, {
					get: desc && desc.get && !desc.configurable ? desc.get : () => from[key],
					enumerable: !desc || desc.enumerable
				});
			}
		}
		return to;
	};
	var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(isNodeMode || !mod || !mod.__esModule || !__hasOwnProp.call(mod, "default") ? __defProp(target, "default", {
		value: mod,
		enumerable: true
	}) : target, mod));
	three = __toESM(three, 1);
	// route-sdk/railway/Crossing.ts
	function gate(scene, offset, m, side, x, half, h, lens, flash) {
		const base = new three.Group(), arm = new three.Group();
		const z = m - side * half;
		base.position.copy(offset(z, x, h));
		const dir = offset(m, x, h).sub(base.position).setY(0).normalize();
		base.quaternion.setFromUnitVectors(new three.Vector3(0, 0, 1), dir);
		const count = Math.ceil(half * 4), step = 2 * half / count;
		const stripes = new three.InstancedMesh(new three.BoxGeometry(.09, .1, step + .001), new three.MeshStandardMaterial(), count);
		for (let i = 0; i < count; i++) {
			stripes.setMatrixAt(i, new three.Matrix4().makeTranslation(0, 0, (i + .5) * step));
			stripes.setColorAt(i, new three.Color(i % 2 ? 2303013 : 0xffcc22));
		}
		arm.add(stripes);
		const post = new three.Mesh(new three.BoxGeometry(.26, 1.1, .34), new three.MeshStandardMaterial({ color: 0xda9b24 }));
		post.position.y = -.4;
		base.add(arm, post);
		const lamps = lens ? [-1, 1].map((k) => {
			const lamp = new three.Mesh(new three.SphereGeometry(.115, 10, 6), new three.MeshBasicMaterial());
			lamp.position.copy(lens(k)).sub(base.position).applyQuaternion(base.quaternion.clone().invert());
			base.add(lamp);
			return lamp;
		}) : [];
		scene.add(base);
		return (s, op, opposing) => {
			base.visible = Math.abs(m - s) < 420;
			if (!base.visible) return;
			const sign = op?.sign ?? 1;
			const close = (distance, length) => Math.min(three.MathUtils.smoothstep(distance, -length - 42, -length - 10), 1 - three.MathUtils.smoothstep(distance, 145, 220));
			const down = Math.max(close((m - s) * sign, op?.size ?? 50), close((m - (op?.lead ?? 1e400)) * sign, 160), opposing == null ? 0 : close((opposing - m) * sign, 52));
			arm.rotation.x = -1.46 * (1 - down);
			flash?.(down > 0 ? Math.floor((op?.time ?? 0) * 2.5) % 2 : -1);
			lamps.forEach((l, i) => l.material.color.setHex(down > 0 && Math.floor((op?.time ?? 0) * 2.5) % 2 === i ? 0xff2414 : 4396049));
		};
	}
	function reverseMarker(start, end, stop, size) {
		return Math.min(end - size - 32, Math.max(start + 32, stop - size));
	}
	// route-sdk/railway/SectionQueue.ts
	function sectionQueue(build, install) {
		const jobs = /* @__PURE__ */ new Map();
		function advance(key, job, deadline) {
			do {
				const result = job.next();
				if (result.done) {
					install(key, result.value);
					jobs.delete(key);
					return;
				}
			} while (performance.now() < deadline);
		}
		return {
			retain(visible) {
				for (const key of jobs.keys()) if (!visible(key)) jobs.delete(key);
			},
			request(key, immediate) {
				const job = jobs.get(key) ?? build(key);
				if (immediate) {
					window.dispatchEvent(new Event("opendgo-chunk"));
					advance(key, job, 1e400);
				} else jobs.set(key, job);
			},
			update() {
				if (!jobs.size) return;
				window.dispatchEvent(new Event("opendgo-chunk"));
				const deadline = performance.now() + 2;
				for (const [key, job] of jobs) {
					advance(key, job, deadline);
					if (performance.now() >= deadline) break;
				}
			}
		};
	}
	// route-sdk/railway/Platform.ts
	function platformMaterials() {
		return [
			"slab",
			"tactile",
			"retaining"
		].map((kind) => {
			const dots = kind === "tactile", wall = kind === "retaining";
			const n = 256, period = dots ? .6 : 2.4;
			const rgb = new Uint8Array(n * n * 4);
			const relief = new Uint8Array(n * n);
			let seed = 1581;
			const noise = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296 - .5;
			const panels = Array.from({ length: 32 }, noise);
			const streak = Array.from({ length: n }, noise);
			for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
				const i = y * n + x;
				const u = x / (dots || wall ? 128 : 64);
				const v = y / (dots ? 128 : wall ? 64 : 32);
				const edge = Math.min(u % 1, 1 - u % 1, v % 1, 1 - v % 1);
				const joint = Math.max(0, 1 - edge * (dots ? 55 : 30));
				const radius = Math.hypot(u * 5 % 1 - .5, v * 5 % 1 - .5);
				const bump = dots ? three.MathUtils.smoothstep(.24 - radius, 0, .1) : 0;
				const pit = wall && Math.hypot(u * 2 % 1 - .5, v % 1 - .5) < .04 ? 1 : 0;
				const grain = noise();
				const tone = 218 + panels[Math.floor(v) * 4 + Math.floor(u)] * 24 + grain * (dots ? 16 : 48) - joint * 79 + bump * 24 - pit * 85 + (wall ? streak[x] * 19 + Math.sin(u * Math.PI * 4) * 6 : 0);
				rgb.set([
					tone,
					tone,
					tone - 3,
					255
				].map((c) => Math.min(255, c)), i * 4);
				relief[i] = 92 + grain * (dots ? 6 : 32) + 145 * bump - joint * 60 - pit * 45;
			}
			const map = new three.DataTexture(rgb, n, n);
			map.colorSpace = three.SRGBColorSpace;
			const bumpMap = new three.DataTexture(relief, n, n, three.RedFormat);
			for (const tex of [map, bumpMap]) {
				tex.wrapS = tex.wrapT = three.RepeatWrapping;
				tex.generateMipmaps = true;
				tex.minFilter = three.LinearMipmapLinearFilter;
				tex.magFilter = three.LinearFilter;
				tex.anisotropy = 4;
				tex.needsUpdate = true;
			}
			const mat = new three.MeshStandardMaterial({
				map,
				bumpMap,
				bumpScale: dots ? .009 : .006,
				roughness: dots ? .62 : .89
			});
			mat.name = "Platform " + kind;
			mat.customProgramCacheKey = () => "platform-" + period;
			mat.onBeforeCompile = (shader) => {
				shader.vertexShader = shader.vertexShader.replace("#include <uv_vertex>", `#include <uv_vertex>
        vec3 span=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
        vec2 metres=abs(normal.y)>.5?span.xz:abs(normal.x)>.5?span.zy:span.xy;
        vMapUv=vBumpMapUv=(uv-.5)*metres/${period}+.5;`);
			};
			return mat;
		});
	}
	// route-sdk/railway/Traffic.ts
	function trafficBatch(group, fleet, cars) {
		if (!cars.length) return;
		fleet.then((models) => {
			const lengths = [
				4.38,
				4.26,
				4.45,
				4.46,
				4.45
			];
			models.forEach((source, index) => {
				const poses = cars.filter((c) => Math.abs(c[2]) % models.length === index);
				if (!source || !poses.length) return;
				source.updateMatrixWorld(true);
				const bounds = new three.Box3().setFromObject(source);
				const scale = lengths[index] / (bounds.max.z - bounds.min.z);
				const center = bounds.getCenter(new three.Vector3());
				const normalize = new three.Matrix4().makeScale(scale, scale, scale).multiply(new three.Matrix4().makeTranslation(-center.x, -bounds.min.y, -center.z));
				source.traverse((part) => {
					if (!(part instanceof three.Mesh)) return;
					const mesh = new three.InstancedMesh(part.geometry, part.material, poses.length);
					poses.forEach(([pos, q], i) => mesh.setMatrixAt(i, new three.Matrix4().makeRotationFromQuaternion(q).setPosition(pos).multiply(normalize).multiply(part.matrixWorld)));
					mesh.receiveShadow = true;
					mesh.name = "Road vehicles";
					group.add(mesh);
				});
			});
		});
	}
	// route-sdk/railway/Windows.ts
	const windowTypes = [
		"pair",
		"balcony",
		"lattice",
		"vertical",
		"small",
		"wide",
		"store"
	];
	const up$1 = new three.Vector3(0, 1, 0);
	const material$1 = new three.MeshStandardMaterial({
		roughness: .24,
		metalness: .17,
		envMapIntensity: .68
	});
	material$1.onBeforeCompile = (shader) => {
		const vary = `
    varying vec2 paneUv;
    varying vec2 extent;
    varying vec3 viewRay;
    varying vec4 recipe;
  `;
		shader.vertexShader = vary + "attribute vec4 windowData;\n" + shader.vertexShader.replace("#include <project_vertex>", `#include <project_vertex>
      mat3 basis=mat3(modelViewMatrix)*mat3(instanceMatrix);
      extent=vec2(length(basis[0]),length(basis[1]));
      viewRay=vec3(dot(mvPosition.xyz,normalize(basis[0])),
                   dot(mvPosition.xyz,normalize(basis[1])),
                  -dot(mvPosition.xyz,normalize(basis[2])));
      paneUv=uv;
      recipe=windowData;`);
		shader.fragmentShader = vary + shader.fragmentShader.replace("#include <opaque_fragment>", `
    float dist=length(viewRay);
    float lod=1.-smoothstep(24.,68.,dist);
    vec2 p=(paneUv-.5)*extent;
    vec2 aa=max(fwidth(p),vec2(.0001));
    if(lod>0.){
      float kind=floor(recipe.x+.5), seed=recipe.y, house=recipe.z;
      float hint=floor(recipe.w+.5);
      bool store=kind==6.;
      vec3 ray=viewRay/max(.025,viewRay.z);
      // Intersect a ray through the aperture with the nearest interior wall.
      vec3 bounds=vec3(extent*.5+vec2(.56,.52),2.4+seed*1.9);
      vec3 origin=vec3(p,0.);
      vec3 t=(bounds-origin*sign(ray))/max(abs(ray),vec3(.0001));
      float hit=min(t.x,min(t.y,t.z));
      vec3 pos=origin+ray*hit;
      vec2 wall=vec2(t.x<hit+.001?pos.z:pos.x,pos.y);
      float light=t.z<=hit?.62:t.x<=hit?.89:pos.y>0.?1.:.42;
      vec3 room=mix(vec3(.145,.128,.10),vec3(.09,.125,.15),house)*light;
      room*=1.-.49*pos.z/bounds.z;
      // Decor, furnishing and curtain choice have independent random streams.
      vec3 picks=fract(vec3(seed)*vec3(71.53,193.13,563.71)+house*vec3(23.7,17.1,31.2));
      float style=store?5.+floor(picks.x*2.):floor(picks.x*5.);
      float flip=picks.y>.5?1.:-1.;
      vec3 timber=mix(vec3(.067,.037,.025),vec3(.25,.17,.092),picks.z);
      vec3 fabric=mix(vec3(.042,.096,.119),vec3(.24,.115,.058),picks.y);
      room*=mix(vec3(1.27,1.07,.88),vec3(.92,1.06,1.3),picks.z);
      if(t.y>hit){
        float u=wall.x*flip;
        vec2 art=abs(vec2(u-.45+picks.z,wall.y-.19-picks.y*.29));
        if(style==1.||style==3.){
          // Tall bookcase or shoji screen on the rear wall.
          if(abs(u)<1.14 && t.z<=hit){
            vec2 grid=fract(wall*vec2(2.2,3.4));
            room=style==3.?vec3(.32,.29,.22):mix(timber,fabric,fract(floor(u*12.)*.61));
            if(grid.x<.07||grid.y<.1)room=timber*.54;
          }
        }else if(max(art.x/.39,art.y/.28)<1.)room=art.x>.34||art.y>.23?timber*.46:fabric*1.6;
        if(pos.y<-.45-picks.y*.37)room*=vec3(.54,.39,.26);
        if(store && pos.y<.72)room*=mix(.36,1.65,step(.18,fract(pos.y*3.)));
      }
      float shelfZ=.72+picks.y*1.32;
      if(hit>shelfZ){
        vec2 q=p+ray.xy*shelfZ;
        q.x=q.x*flip+(picks.z-.5)*extent.x*.73;
        if(style==0.){
          // Sofa and cushions.
          if(abs(q.x)<.95 && q.y<-.14)room=fabric*(.72+.22*step(.05,fract(q.x*1.7)));
          if(length((q-vec2(.47,-.17))*vec2(4.,6.))<1.)room=timber*1.6;
        }else if(style==1.||style==6.){
          // Desk, monitor and stand.
          if(abs(q.x)<.76 && abs(q.y+.27)<.04)room=timber;
          if(abs(q.x)<.05 && q.y>-.27 && q.y<.1)room=vec3(.032);
          if(abs(q.x)<.32 && abs(q.y-.04)<.19)room=vec3(.026,.046,.062);
        }else if(style==2.||style==5.){
          // Storage or shop display.
          if(abs(q.x)<(store?extent.x*.46:.67)){
            if(q.y<-.26)room=timber;
            float book=fract(q.x*8.),id=floor(q.x*8.);
            float h=.12+.22*fract(id*.618+picks.y);
            if(q.y>=-.26 && q.y<h-.26 && book<.88)room=mix(fabric,vec3(.32,.27,.2),fract(id*.37));
          }
        }else if(style==3.){
          if(abs(q.x)<.72 && abs(q.y+.48)<.055)room=timber;
          if(abs(q.x-.46)<.026 && q.y<.2)room=timber;
          if(abs(q.x-.46)<.17-.18*q.y && abs(q.y-.21)<.115)room=vec3(.56,.44,.27);
        }else{
          if(abs(q.x)<.92 && q.y<-.24)room=timber;
          if(abs(q.x)<.54 && abs(q.y-.14)<.29)room=vec3(.018,.028,.039);
        }
      }
      // Pot and offset foliage on a second plane closer to the sill.
      if(picks.y>.46 && hit>.36){
        vec2 pot=p+ray.xy*.36;
        pot.x-=flip*.29*extent.x;
        pot.y+=extent.y*.5;
        if(abs(pot.x)<.074+.17*pot.y && pot.y<.17)room=vec3(.31,.17,.085);
        if(length((pot-vec2(.041,.295))*vec2(9.,6.4))<1.||
           length((pot-vec2(-.075,.235))*vec2(10.,10.))<1.)room=vec3(.048,.13,.051);
      }
      // Curtain plane is set behind the glass. Limit displacement at grazing angles.
      vec2 cloth=p+ray.xy*min(hit,.105);
      float opening=hint==4.?.13:seed<.17?0.:seed<.67?.12+1.06*seed:1.8;
      float fold=cos(cloth.x*51.+seed*8.);
      float coverage=smoothstep(-aa.x,aa.x,abs(cloth.x)-opening*extent.x*.5);
      vec3 linen=mix(vec3(.33,.31,.26),vec3(.17,.24,.26),fract(seed*7.));
      linen*=.88+.15*fold*(1.-smoothstep(.025,.095,aa.x))+.08*cloth.y;
      if(hint==3. || (seed>.85 && hint!=4. && !store)){
        coverage=step((.34-seed*.76)*extent.y,cloth.y);
        linen=vec3(.235,.23,.212)*(.96+.22*cos(cloth.y*94.)*(1.-smoothstep(.012,.052,aa.y)));
      }
      if(!store)room=mix(room,linen,.91*coverage);
      float grazing=1.-clamp(viewRay.z/dist,0.,1.);
      vec3 glass=mix(room,outgoingLight,.21+.56*grazing*grazing);
      // Sash widths in metres with screen-space filtering for motion.
      float panes=kind==2.?8.:kind==3.?1.:kind==5.?4.:store?max(2.,floor(extent.x/1.22)):2.;
      vec2 edge=.5*extent-abs(p);
      float bar=abs(fract(paneUv.x*panes+.5)-.5)*extent.x/panes;
      float transom=(kind==2.||kind==5.||store)?abs(p.y-.27*extent.y):2.;
      vec2 gap=min(edge-.046,vec2(bar-(kind==2.?.014:.024),transom-.022));
      vec2 clearPane=smoothstep(-aa,aa,gap);
      vec3 frame=hint==2.|| (hint!=1. && house>.48)?vec3(.56,.54,.49):vec3(.065,.057,.049);
      glass*=.79+.21*smoothstep(.0,.12,edge.y);
      outgoingLight=mix(outgoingLight,mix(frame,glass,clearPane.x*clearPane.y),lod);
    }
    #include <opaque_fragment>`);
	};
	var WindowBatch = class {
		matrices = [];
		params = [];
		colors = [];
		add(a, b, out, height, kind, house, hint, tint) {
			const center = a.clone().lerp(b, .5).addScaledVector(out, .065);
			const rotation = new three.Quaternion().setFromRotationMatrix(new three.Matrix4().lookAt(out, new three.Vector3(), up$1));
			const size = new three.Vector3(a.distanceTo(b), height, 1);
			this.matrices.push(new three.Matrix4().compose(center, rotation, size));
			const seed = Math.sin(center.x * 12.9898 + center.y * 78.233 + center.z * 37.719) * 43758.5453;
			this.params.push(Math.max(0, windowTypes.indexOf(kind)), seed - Math.floor(seed), house, Math.max(0, "-dfrc".indexOf(hint)));
			this.colors.push(...new three.Color(tint).toArray());
		}
		flush(group) {
			if (!this.matrices.length) return;
			const geometry = new three.PlaneGeometry();
			geometry.setAttribute("windowData", new three.InstancedBufferAttribute(new Float32Array(this.params), 4));
			const mesh = new three.InstancedMesh(geometry, material$1, this.matrices.length);
			this.matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
			mesh.instanceColor = new three.InstancedBufferAttribute(new Float32Array(this.colors), 3);
			mesh.name = "Interior windows";
			mesh.receiveShadow = true;
			group.add(mesh);
		}
	};
	// route-sdk/railway/Facade.ts
	const finishes = "pstcwm";
	function facadeMaterial(atlas, boxFinish) {
		const mat = new three.MeshStandardMaterial({
			vertexColors: true,
			side: three.DoubleSide,
			roughness: .9
		});
		if (!atlas) return mat;
		atlas.colorSpace = three.NoColorSpace;
		atlas.wrapS = atlas.wrapT = three.ClampToEdgeWrapping;
		mat.normalMap = atlas;
		if (boxFinish) {
			mat.vertexColors = false;
			mat.name = "Facade " + boxFinish;
		}
		mat.customProgramCacheKey = () => "facade-" + (boxFinish ?? "mesh");
		mat.onBeforeCompile = (s) => {
			s.vertexShader = "attribute vec2 finish; varying vec2 vFinish;\n" + s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
      vFinish=finish;`);
			if (boxFinish) s.vertexShader = s.vertexShader.replace("attribute vec2 finish;", "").replace("vFinish=finish;", `vec3 span=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
        vec2 extent=abs(normal.y)>.5?span.xz:abs(normal.x)>.5?span.zy:span.xy;
        vNormalMapUv=uv*extent;
        vFinish=vec2(${{
				plaster: 0,
				tile: 2,
				concrete: 3,
				metal: 5
			}[boxFinish]}.0,fract(dot(instanceMatrix[3].xz,vec2(.037,.019))));`);
			s.fragmentShader = "varying vec2 vFinish;\n" + s.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
        float kind=floor(vFinish.x+.5);
        float seed=vFinish.y;
        float detail=(1.-smoothstep(22.,95.,length(vViewPosition)))*step(-.5,kind);
        vec2 metres=vNormalMapUv;
        // Preserve the physical pitch across wide walls, doors and windows.
        float span=kind==2.?1.28:kind==1.?1.44:kind==5.?1.6:kind==4.?1.36:2.4;
        vec2 tile=metres/span+vec2(seed,0.);
        vec2 scale=vec2(256.)/vec2(864.,576.);
        vec2 dx=dFdx(tile)*scale,dy=dFdy(tile)*scale;
        vec2 wallSlope=vec2(0.);
        float finishRough=.9;
        float finishMetal=0.;
        if(detail>0.){
          vec2 cell=vec2(mod(kind,3.),1.-floor(kind/3.));
          vec2 tc=cell/vec2(3.,2.)+(fract(tile)+.0625)*scale;
          vec3 sampleWall=textureGrad(normalMap,tc,dx,dy).rgb;
          // Stop sampling coarse mip levels before adjacent atlas cells bleed.
          float crisp=1.-smoothstep(.035,.095,max(length(dx/scale),length(dy/scale)));
          float relief=detail*crisp;
          float grain=sampleWall.b-.502;
          float foot=1.-smoothstep(.22,.6,metres.y);
          float streak=sin(metres.x*1.8+seed*25.)*sin(metres.x*4.+seed*70.);
          float stain=exp(-max(0.,metres.y-.3)*1.32)*(.12+.05*streak);
          diffuseColor.rgb*=max(.3,1.+grain*1.36*relief);
          diffuseColor.rgb*=1.-detail*(stain+.17*foot);
          wallSlope=(sampleWall.rg-.502)*1.75*relief;
          float rough=kind==2.?.46:kind==5.?.55:kind==4.?.8:.91;
          finishRough=mix(.9,rough-.23*grain*crisp,detail);
          if(kind==5.)finishMetal=.28*detail;
        }`).replace("#include <roughnessmap_fragment>", "float roughnessFactor=finishRough;").replace("#include <metalnessmap_fragment>", "float metalnessFactor=finishMetal;").replace("#include <normal_fragment_maps>", "if(detail>0.) normal=normalize(tbn*vec3(wallSlope,1.));");
		};
		return mat;
	}
	// route-sdk/railway/Understory.ts
	function plant(shrub) {
		const p = [], c = [], idx = [];
		for (let i = 0; i < (shrub ? 16 : 18); i++) {
			const angle = i * 2.39996, r = Math.sqrt((i + .5) / 18);
			const put = (d, y, w, t) => {
				p.push(d * Math.sin(angle) + w * Math.cos(angle), y, d * Math.cos(angle) - w * Math.sin(angle));
				c.push(t, t * (.91 + .08 * r), t * .75);
			};
			const j = p.length / 3;
			if (shrub) {
				const h = .15 + i % 6 * .135, d = .11 + .28 * r;
				put(0, 0, -.012, .2);
				put(0, 0, .012, .2);
				put(d, h, 0, .55);
				put(d * .79, h * .92, 0, .38);
				put(d + .09, h + .09, -.072, .66);
				put(d + .082, h + .055, 0, .81);
				put(d + .09, h + .09, .072, .72);
				put(d + .22, h + .11, 0, .98);
				idx.push(j, j + 1, j + 2, j + 3, j + 4, j + 5, j + 3, j + 5, j + 6, j + 4, j + 7, j + 5, j + 5, j + 7, j + 6);
			} else {
				const h = (1 - .45 * r) * (.77 + .23 * Math.sin(17 * i)), w = .019 + .015 * r;
				put(.21 * r, 0, -w, .18);
				put(.21 * r, 0, w, .18);
				put(.36 * r, .61 * h, -w * .68, .66);
				put(.36 * r, .61 * h, w * .68, .66);
				put(.64 * r, h, 0, 1);
				idx.push(j, j + 1, j + 2, j + 2, j + 1, j + 3, j + 2, j + 3, j + 4);
			}
		}
		const geo = new three.BufferGeometry();
		geo.setAttribute("position", new three.Float32BufferAttribute(p, 3));
		geo.setAttribute("color", new three.Float32BufferAttribute(c, 3));
		geo.setIndex(idx);
		geo.computeVertexNormals();
		return geo;
	}
	const shapes = [plant(false), plant(true)];
	const material = new three.MeshLambertMaterial({
		side: three.DoubleSide,
		vertexColors: true
	});
	material.onBeforeCompile = (s) => {
		s.vertexShader = s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
    float dist=length((modelViewMatrix * instanceMatrix[3]).xyz);
    transformed*=1.-smoothstep(25.,49.,dist);`);
	};
	function understory(at) {
		const patches = /* @__PURE__ */ new Map();
		const up = new three.Vector3(0, 1, 0);
		const patch = (group, start) => {
			let state = start + 781;
			const random = () => (state = Math.imul(1664525, state) + 0x3c6ef35f >>> 0) / 4294967296;
			const bins = /* @__PURE__ */ new Map();
			const scatter = (m, x, base, shrub = false, place = at) => {
				const key = Math.floor(m / 30) * 2 + Number(shrub);
				const list = bins.get(key) ?? [];
				bins.set(key, list);
				const count = shrub ? 4 : 6;
				for (let i = 0; i < count; i++) {
					const h = (shrub ? .38 : .17) * (1 + random() * 1.35);
					const size = shrub ? h * .72 : .22 + random() * .21;
					const point = place(m + (random() - .5) * (shrub ? .8 : 1.46), x + (random() - .5) * .31, base - .025);
					const mat = new three.Matrix4().compose(point, new three.Quaternion().setFromAxisAngle(up, random() * 6.28), new three.Vector3(size, h, size));
					const color = new three.Color(shrub ? 5600061 : 7901258).lerp(new three.Color(shrub ? 0xaac463 : 0xd5bf71), random() ** 2);
					list.push([mat, color]);
				}
			};
			const flush = () => {
				for (const [key, list] of bins) {
					const mesh = new three.InstancedMesh(shapes[key % 2], material, list.length);
					list.forEach(([mat, color], i) => {
						mesh.setMatrixAt(i, mat);
						mesh.setColorAt(i, color);
					});
					mesh.receiveShadow = true;
					mesh.visible = false;
					group.add(mesh);
					const id = Math.floor(key / 2);
					if (!patches.has(id)) patches.set(id, []);
					patches.get(id).push(mesh);
				}
			};
			return {
				scatter,
				flush
			};
		};
		let last = -100;
		function update(m) {
			const id = Math.floor(m / 30);
			if (id === last) return;
			for (let k = last - 2; k <= last + 2; k++) for (const obj of patches.get(k) ?? []) obj.visible = false;
			for (let k = id - 2; k <= id + 2; k++) for (const obj of patches.get(k) ?? []) obj.visible = true;
			last = id;
		}
		return {
			patch,
			update
		};
	}
	// route-sdk/railway/StreetMaterials.ts
	function pavement() {
		const n = 512, len = n * n;
		let state = 7061;
		const random = () => (state = Math.imul(1664525, state) + 0x3c6ef35f >>> 0) / 4294967296;
		const grid = Float32Array.from({ length: len }, () => random() - .5);
		function noise(x, y, k) {
			const a = Math.floor(x / k), b = Math.floor(y / k), t = x / k - a, u = y / k - b;
			const v = (i, j) => grid[(a + i) % (n / k) + n * ((b + j) % (n / k))];
			return (v(0, 0) * (1 - t) + v(1, 0) * t) * (1 - u) + (v(0, 1) * (1 - t) + v(1, 1) * t) * u;
		}
		const height = Float32Array.from(grid, (g, i) => g * .72 + noise(i % n, i >> 9, 4) * .4);
		const color = new Uint8Array(len * 4), normal = new Uint8Array(len * 4), rough = new Uint8Array(len * 4);
		for (let i = 0; i < len; i++) {
			const x = i % n, y = i >> 9;
			const dx = height[i] - height[y * n + (x + 1) % n], dy = height[i] - height[(i + n) % len];
			const tone = Math.max(0, Math.min(255, 202 + height[i] * 81 + noise(x, y, 32) * 35 + noise(x, y, 128) * 28));
			color.set([
				tone,
				tone,
				tone,
				255
			], 4 * i);
			normal.set([
				128 + dx * 76,
				128 + dy * 76,
				248,
				255
			], 4 * i);
			rough.set([
				0,
				211 + height[i] * 54,
				0,
				255
			], 4 * i);
		}
		function texture(data) {
			const t = new three.DataTexture(data, n, n);
			t.generateMipmaps = true;
			t.anisotropy = 8;
			t.wrapS = t.wrapT = three.RepeatWrapping;
			t.minFilter = three.LinearMipmapLinearFilter;
			t.magFilter = three.LinearFilter;
			t.needsUpdate = true;
			return t;
		}
		const map = texture(color);
		map.colorSpace = three.SRGBColorSpace;
		const pavementMat = new three.MeshStandardMaterial({
			map,
			normalMap: texture(normal),
			normalScale: new three.Vector2(.56, .56),
			roughnessMap: texture(rough),
			vertexColors: true,
			side: three.DoubleSide
		});
		pavementMat.onBeforeCompile = (s) => {
			s.fragmentShader = s.fragmentShader.replace("#include <map_fragment>", `#include <map_fragment>
      float relief=1.-smoothstep(18.,85.,length(vViewPosition));
      vec3 grit=texture2D(map,vMapUv*2.6).rgb;
      diffuseColor.rgb*=1.16+relief*(grit-.6)*.66;`).replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
      normal=normalize(mix(tbn[2],normal,relief));`);
		};
		return pavementMat;
	}
	function ribbon(group, at, a, b, material, ground = false) {
		const xyz = [], uv = [], rgb = [], idx = [];
		const cuts = ground ? [
			-52,
			-6,
			6,
			52
		] : [
			-5.32,
			-4.8,
			-4,
			-3.3,
			-2.4,
			-1.42,
			-1.41,
			-1.3,
			-.72,
			-.64,
			-.5,
			-.38,
			.38,
			.5,
			.64,
			.72,
			1.3,
			1.41,
			1.42,
			2.4,
			3.3,
			4,
			4.8,
			5.32
		];
		const steps = Math.ceil(b - a);
		for (let j = 0; j <= steps; j++) {
			const m = a + (b - a) * j / steps;
			cuts.forEach((x, k) => {
				const d = Math.abs(x), rail = d <= 1.41;
				const h = ground ? -.51 : rail ? -.024 : -.034;
				xyz.push(...at(m, x, h).toArray());
				uv.push(...ground ? [.5 + x / 104, 1 - j / steps] : [x / 4, m / 4]);
				const tint = new three.Color(rail ? d >= .5 && d <= .72 ? 8680543 : 0xc3ab81 : d === 2.4 || d === 4 ? 7763832 : 9013643);
				rgb.push(...tint.toArray());
				if (k && j) {
					const i = j * cuts.length + k, l = i - cuts.length;
					idx.push(l - 1, i, i - 1, l - 1, l, i);
				}
			});
		}
		const geo = new three.BufferGeometry();
		geo.setAttribute("position", new three.Float32BufferAttribute(xyz, 3));
		geo.setAttribute("color", new three.Float32BufferAttribute(rgb, 3));
		geo.setAttribute("uv", new three.Float32BufferAttribute(uv, 2));
		geo.setIndex(idx);
		geo.computeVertexNormals();
		const mesh = new three.Mesh(geo, material);
		mesh.receiveShadow = true;
		group.add(mesh);
	}
	function terrain(group, at, a, b, map, detail, has) {
		const position = [], uv = [], grain = [], index = [];
		const steps = Math.ceil((b - a) / 1.5);
		for (let j = 0; j < steps; j++) {
			const lo = a + (b - a) * j / steps, hi = a + (b - a) * (j + 1) / steps, mid = (lo + hi) / 2;
			if (has("bridge", mid)) continue;
			const left = has("coast", mid) ? -15 : -52;
			const y = has("elevated", mid) ? -6.82 : -.55;
			const cuts = [
				left,
				-6,
				6,
				22,
				52
			];
			const first = position.length / 3;
			for (const m of [lo, hi]) for (const x of cuts) {
				position.push(...at(m, x, y).toArray());
				uv.push(.5 + x / 104, 1 - (m - a) / (b - a));
				grain.push(x / 5, m / 5);
			}
			for (let k = 1; k < cuts.length; k++) {
				const i = first + k, l = i + cuts.length;
				index.push(i - 1, l, l - 1, i - 1, i, l);
			}
		}
		const geo = new three.BufferGeometry();
		geo.setAttribute("position", new three.Float32BufferAttribute(position, 3));
		geo.setAttribute("uv", new three.Float32BufferAttribute(uv, 2));
		geo.setAttribute("uv1", new three.Float32BufferAttribute(grain, 2));
		geo.setIndex(index);
		geo.computeVertexNormals();
		map.wrapS = map.wrapT = three.ClampToEdgeWrapping;
		const material = typeof detail === "function" ? detail(map, a) : new three.MeshStandardMaterial({
			map,
			normalMap: detail.normalMap,
			roughnessMap: detail.roughnessMap,
			normalScale: new three.Vector2(.48, .48),
			side: three.DoubleSide
		});
		const mesh = new three.Mesh(geo, material);
		mesh.receiveShadow = true;
		group.add(mesh);
	}
	function groundLayers(load) {
		const layer = (name) => {
			const tex = load(name + ".png");
			tex.colorSpace = three.NoColorSpace;
			tex.channel = 1;
			tex.anisotropy = 2;
			return tex;
		};
		const chips = layer("chips"), grass = layer("sward"), road = layer("asphalt");
		return (map, start) => {
			const weights = layer("mix-" + start);
			weights.flipY = map.flipY;
			weights.wrapS = weights.wrapT = three.ClampToEdgeWrapping;
			const mat = new three.MeshStandardMaterial({
				map,
				normalMap: chips,
				side: three.DoubleSide,
				roughness: .9
			});
			mat.addEventListener("dispose", () => weights.dispose());
			mat.onBeforeCompile = (s) => {
				s.uniforms.coverWeights = { value: weights };
				s.uniforms.grassTile = { value: grass };
				s.uniforms.roadTile = { value: road };
				s.fragmentShader = "uniform sampler2D coverWeights,grassTile,roadTile;\n" + s.fragmentShader.replace("#include <map_fragment>", `#include <map_fragment>
          float rangeM=length(vViewPosition);
          float nearMix=1.-smoothstep(16.,80.,rangeM);
          vec2 slope=vec2(0.);
          float surfaceRough=.9;
          vec2 uvM=vNormalMapUv*5.;
          vec2 dx=dFdx(uvM),dy=dFdy(uvM);
          vec2 mx=dFdx(vMapUv),my=dFdy(vMapUv);
          if(nearMix>0.){
            vec3 w=textureGrad(coverWeights,vMapUv,mx,my).rgb;
            float neutral=max(0.,1.-dot(w,vec3(1.)));
            vec3 turf=textureGrad(grassTile,uvM/2.,dx/2.,dy/2.).rgb;
            vec3 rock=textureGrad(normalMap,uvM/2.5,dx/2.5,dy/2.5).rgb;
            vec3 tar=textureGrad(roadTile,uvM/2.,dx/2.,dy/2.).rgb;
            vec3 grain=vec3(turf.b,rock.b,tar.b)-.5;
            float micro=dot(grain,w*vec3(1.5,1.6,1.1))+neutral*grain.b*.58;
            diffuseColor.rgb*=max(.32,1.+micro*nearMix);
            slope=((turf.rg-.5)*w.r+(rock.rg-.5)*w.g+(tar.rg-.5)*(.65*w.b+.28*neutral))*nearMix*1.7;
            surfaceRough=mix(.9,clamp(dot(w,vec3(.96,.86,.76))+neutral*.9-.23*micro,.55,1.),nearMix);
          }`).replace("#include <roughnessmap_fragment>", "float roughnessFactor=surfaceRough;").replace("#include <normal_fragment_maps>", "normal=normalize(tbn*vec3(slope,1.));");
			};
			return mat;
		};
	}
	function trackBed(load) {
		const chips = load("chips.png");
		chips.colorSpace = three.NoColorSpace;
		chips.repeat.set(1.65, .72);
		const mat = new three.MeshStandardMaterial({
			map: load("rocky_gravel.jpg"),
			normalMap: chips
		});
		mat.onBeforeCompile = (s) => {
			s.fragmentShader = s.fragmentShader.replace("#include <map_fragment>", `#include <map_fragment>
      float lum=dot(diffuseColor.rgb,vec3(.299,.587,.114));
      diffuseColor.rgb=mix(vec3(lum)*vec3(1.12,1.,.92),diffuseColor.rgb,.14)*1.92;`);
		};
		addStoneDetail(mat, chips);
		return mat;
	}
	function addStoneDetail(mat, chips) {
		mat.bumpMap = null;
		mat.normalMap = chips;
		const tint = mat.onBeforeCompile;
		const key = mat.customProgramCacheKey();
		mat.customProgramCacheKey = () => "chips-" + key;
		mat.onBeforeCompile = (s, renderer) => {
			tint.call(mat, s, renderer);
			s.fragmentShader = s.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
      float fine=1.-smoothstep(14.,70.,length(vViewPosition));
      vec3 chip=texture2D(normalMap,vNormalMapUv).rgb;
      diffuseColor.rgb*=max(.3,1.+fine*(chip.b-.5)*1.95);`).replace("#include <roughnessmap_fragment>", "float roughnessFactor=.89+(.5-chip.b)*.18*fine;").replace("#include <normal_fragment_maps>", "normal=normalize(tbn*vec3((chip.rg-.5)*2.2*fine,1.));");
		};
	}
	// route-sdk/railway/LocalLine.ts
	let base;
	function setAssetBase(url) {
		base = url;
	}
	const leafMat = new three.MeshLambertMaterial({
		side: three.DoubleSide,
		alphaTest: .35,
		alphaToCoverage: true
	});
	const stone = new three.MeshStandardMaterial();
	const ballast = new three.MeshStandardMaterial();
	const up = new three.Vector3(0, 1, 0);
	const white = 0xe9e6d9;
	const iron = 5660257;
	const green = 1533262;
	const yellow = 0xf7b42c;
	const dark = 3159095;
	const unit = new three.BoxGeometry();
	const leaves = new three.PlaneGeometry(1, 1);
	const matte = new three.MeshStandardMaterial({ roughness: .86 });
	const steel = new three.MeshStandardMaterial({
		metalness: .38,
		roughness: .34
	});
	const coastRoad = pavement();
	coastRoad.vertexColors = false;
	for (const tex of [
		coastRoad.map,
		coastRoad.normalMap,
		coastRoad.roughnessMap
	]) tex.repeat.set(3, .5);
	const platform = platformMaterials();
	var Batch = class {
		items = Array.from({ length: 6 + platform.length }, () => []);
		add(center, size, rotation, c, k = 0) {
			this.items[k].push([new three.Matrix4().compose(center, rotation, size), c]);
		}
		beam(a, b, w, h, c, k = 0) {
			const len = b.clone().sub(a).length();
			if (len < .001) return;
			const q = new three.Quaternion().setFromRotationMatrix(new three.Matrix4().lookAt(b, a, up));
			this.add(a.clone().lerp(b, .5), new three.Vector3(w, h, len + .012), q, c, k);
		}
		flush(group, bed) {
			this.items.forEach((list, k) => {
				if (!list.length) return;
				const mesh = new three.InstancedMesh(k === 2 ? leaves : unit, [
					matte,
					steel,
					leafMat,
					stone,
					bed,
					coastRoad,
					...platform
				][k], list.length);
				list.forEach(([mat, col], i) => {
					mesh.setMatrixAt(i, mat);
					mesh.setColorAt(i, new three.Color(col));
				});
				mesh.receiveShadow = mesh.castShadow = true;
				group.add(mesh);
			});
		}
	};
	function sign(group, s, p, side) {
		const canvas = document.createElement("canvas");
		canvas.width = 640;
		canvas.height = 160;
		const c = canvas.getContext("2d");
		c.fillStyle = "#fdfaf2";
		c.fillRect(0, 0, 640, 160);
		c.fillStyle = "#114e40";
		c.fillRect(0, 110, 640, 50);
		c.font = "bold 66px sans-serif";
		c.textAlign = "center";
		c.fillText(s.name, 320, 80);
		c.fillStyle = "white";
		c.font = "bold 33px sans-serif";
		c.fillText(s.code, 320, 147);
		const texture = new three.CanvasTexture(canvas);
		texture.colorSpace = three.SRGBColorSpace;
		const panel = new three.Mesh(new three.PlaneGeometry(2.45, .62), new three.MeshBasicMaterial({ map: texture }));
		panel.position.copy(p.at(side * 3, 3.31));
		panel.lookAt(panel.position.clone().sub(p.forward).addScaledVector(p.right, -side * .3));
		group.add(panel);
	}
	function mount(scene, { frame, length, manifest, data, car, fleet }) {
		const textures = new three.TextureLoader();
		function texture(file) {
			const tex = textures.load(new URL("nature/" + file, base).href);
			tex.colorSpace = three.SRGBColorSpace;
			tex.anisotropy = 4;
			tex.wrapS = tex.wrapT = three.RepeatWrapping;
			return tex;
		}
		const uv = leaves.attributes.uv;
		for (let i = 0; i < uv.count; i++) uv.setXY(i, .005 + uv.getX(i) * .49, .505 + uv.getY(i) * .49);
		leafMat.map = texture("foliage.webp");
		stone.map = texture("concrete_wall_004.jpg");
		const bed = data.groundDetail === 1 ? trackBed(texture) : ballast;
		if (bed === ballast) ballast.map = texture("rocky_gravel.jpg");
		const sky = texture("sky.jpg");
		sky.mapping = three.EquirectangularReflectionMapping;
		scene.environment = sky;
		scene.environmentIntensity = .27;
		const { stations } = manifest, { branches, spans, platforms, homes, crossings } = data;
		const has = (key, d) => spans[key]?.some(([l, r]) => l <= d && d <= r);
		const offset = (m, x, y) => {
			const s = three.MathUtils.clamp(m, 0, length), p = frame(s);
			return p.at(x, y).addScaledVector(p.forward, m - s);
		};
		const width = 180, cache = /* @__PURE__ */ new Map();
		const detail = data.streetDetails;
		const styles = new Map(homes.map((home, i) => [home, detail?.profiles?.[i]]));
		const asphalt = detail?.surfaces?.length ? pavement() : null;
		const plants = understory(offset);
		const surface = data.groundDetail === 1 ? groundLayers(texture) : data.land ? pavement() : null;
		if (surface && typeof surface !== "function") {
			surface.normalMap.channel = 1;
			surface.roughnessMap.channel = 1;
		}
		const fronts = new Map(homes.map((home, i) => [home, detail?.frontages[i]]));
		const walls = data.walls?.length === homes.length ? data.walls : void 0;
		const exterior = facadeMaterial(walls ? texture("walls.png") : void 0);
		const finishByHome = new Map(homes.map((home, i) => [home, walls?.[i]?.toLowerCase()]));
		const windowLabels = new Map(homes.map((home, i) => [home, data.windows?.slice(2 * i, 2 * i + 2)]));
		const stacks = /* @__PURE__ */ new Map();
		for (const home of homes) {
			const key = Math.floor(home[0] / width);
			if (!stacks.has(key)) stacks.set(key, []);
			stacks.get(key).push(home);
		}
		function* section(key) {
			let seed = key + 121;
			const rand = () => (seed = Math.imul(seed, 1664525) + 0x3c6ef35f >>> 0) / 4294967296;
			const start = key * width, end = Math.min(length, start + width);
			const group = new three.Group(), q = new Batch();
			const wild = data.groundDetail === 1 ? plants.patch(group, start) : null;
			const box = (m, x, y, w, h, l, c, k = 0) => {
				const p = frame(m);
				q.add(offset(m, x, y), new three.Vector3(w, h, l), new three.Quaternion().setFromRotationMatrix(new three.Matrix4().lookAt(p.forward, new three.Vector3(), up)), c, k);
			};
			const run = (m, x, y, w, h, l, c, k = 0) => q.beam(offset(m, x, y), offset(m + l, x, y), w, h, c, k);
			const cross = (m, a, b, y, h, l, c) => box(m, (a + b) / 2, y, Math.abs(a - b), h, l, c);
			const post = (m, x, h, w, c) => {
				const deck = has("elevated", m) || has("bridge", m);
				const foot = deck ? -.48 : -.85;
				q.beam(offset(m, x, foot), offset(m, x, h), w, w, c);
				if (deck && Math.abs(x) > 2.48) cross(m, Math.sign(x) * 2.25, x + Math.sign(x) * .32, -.57, .48, .75, 9079945);
				if (h >= 5 && c !== 6771002) box(m, x, foot + .42, w + .19, .85, w + .19, 9671308);
			};
			const cars = [];
			function vehicle(m, x, y, dir, variant) {
				const p = offset(m, x, y);
				const q = new three.Quaternion().setFromRotationMatrix(new three.Matrix4().lookAt(offset(m + dir, x, y), p, up));
				cars.push([
					p,
					q,
					variant
				]);
				box(m, x, y + .008, 1.6, .012, 3.65, 3552824);
			}
			const clutter = (m, x, size = 1.6 + rand() * 2.2) => {
				post(m, x, size * 1.6, .23, 6771002);
				for (let i = 0; i < 12; i++) q.add(offset(m + rand() * 2 - 1, x + rand() * 1.8 - .9, size * (.7 + rand())), new three.Vector3(size * 1.55, size * 1.7, 1), new three.Quaternion().setFromEuler(new three.Euler(rand() * .6 - .3, rand() * 6, .3 - rand() * .6)), [
					0xf2f8c0,
					0xb4d893,
					0xd1e99e,
					0x98bb89
				][i % 4], 2);
			};
			function bush(m, x, h) {
				for (let i = 0; i < 3; i++) {
					const angle = i * 2.4;
					q.add(offset(m + Math.cos(angle) * h * .24, x + Math.sin(angle) * h * .22, -.57 + h * (.38 + rand() * .16)), new three.Vector3(h * (1.12 + rand() * .32), h, 1), new three.Quaternion().setFromEuler(new three.Euler(.13 - rand() * .26, angle, .24 - rand() * .48)), [
						0xb4cc83,
						0xb0cf9b,
						7639127,
						0xc0d787,
						0x9cb880
					][i], 2);
				}
			}
			function garden(m, x, kind) {
				const side = Math.sign(x);
				if (kind === "verge") {
					wild?.scatter(m, x, -.35, true);
					wild?.scatter(m - .49, x, -.35);
					wild?.scatter(m + .52, x, -.35);
				} else if (kind === "shrub" || kind === "hedge" || kind === "sapling") {
					wild?.scatter(m, x - side * .34, -.55, true);
					wild?.scatter(m, x - side * .45, -.55);
				}
				if (kind === "verge") {
					const h = rand() > .39 ? 1.4 + rand() * .69 : .48 + rand() * .52;
					const rim = rand() < .5 ? 9734783 : 0xa7a397;
					box(m, x, -.475, .84, .18, 2.86, rim, 3);
					box(m, x, -.376, .72, .05, 2.74, 4340011);
					for (let j = -2; j <= 2; j++) bush(m + j * .51, x, h * (.77 + rand() * .29));
					return;
				}
				if (kind === "sapling") {
					clutter(m, x, 1.28 + rand() * .83);
					bush(m - .54, x - side * .5, .86);
					bush(m + .51, x, .61);
					return;
				}
				if (kind === "shrub") {
					bush(m, x, .58 + rand() * .54);
					return;
				}
				const fence = kind === "fence";
				const edge = x - side * .51;
				const stoneColor = rand() < .5 ? 0xa39d92 : 8552312;
				box(m, edge, fence ? -.27 : -.46, .16, fence ? .62 : .22, 2.7, stoneColor, 3);
				if (fence) {
					box(m, edge, .05, .21, .075, 2.73, 0xbcbab0);
					for (const y of [.16, .7]) box(m, edge, y, .05, .048, 2.66, iron, 1);
					for (let i = -7; i <= 7; i++) box(m + i * .185, edge, .39, .034, .65, .034, iron, 1);
				}
				const height = fence ? 1.32 : .74 + rand() * .52;
				for (let j = -1; j <= 1; j++) bush(m + j * .79, x, height * (.85 + rand() * .23));
			}
			function board(m, x, y, text, w, h, bg, ink) {
				const c = document.createElement("canvas");
				c.width = 512;
				c.height = 128;
				const ctx = c.getContext("2d");
				ctx.fillStyle = "#" + bg.toString(16).padStart(6, "0");
				ctx.fillRect(0, 0, 512, 128);
				ctx.fillStyle = ink;
				ctx.font = "bold 90px sans-serif";
				ctx.textAlign = "center";
				ctx.fillText(text, 256, 96, 490);
				const map = new three.CanvasTexture(c);
				map.colorSpace = three.SRGBColorSpace;
				const sign = new three.Mesh(new three.PlaneGeometry(w, h), new three.MeshBasicMaterial({ map }));
				sign.position.copy(offset(m, x, y));
				sign.lookAt(offset(m - 3, x, y));
				group.add(sign);
				return sign;
			}
			for (const [m, side, label] of detail?.warnings ?? []) if (m >= start && m < end) {
				post(m, side * 5.2, 5.6, .16, iron);
				cross(m, side * 5.2, side * 2.2, 5.55, .1, .1, dark);
				box(m, side * 3.45, 5.06, 2.05, .77, .24, dark);
				board(m - .13, side * 3.45, 5.06, label, 1.94, .62, 2366759, "#ff434e");
			}
			for (const [m, side, len] of detail?.roadExits ?? []) if (m >= start && m < end) {
				const p = frame(m);
				const forward = p.center.clone().sub(frame(m - 6).center).setY(0).normalize().addScaledVector(p.right, side * .46);
				const lateral = new three.Vector3(-forward.z, 0, forward.x).normalize();
				const at = (d, x, y) => p.center.clone().addScaledVector(forward, d).addScaledVector(lateral, x).addScaledVector(up, y);
				q.beam(at(-2, 0, -.28), at(len, 0, -.28), 10.2, .35, iron);
				for (const x of [
					-4.6,
					0,
					4.6
				]) q.beam(at(x * side < 0 ? 16 : 5, x, -.09), at(len, x, -.09), .13, .02, x ? white : yellow);
				for (let i = 0; i < 10; i++) q.beam(at(10, i * .9 - 4.1, -.09), at(13, i * .9 - 4.1, -.09), .46, .022, white);
				for (const s of [-1, 1]) {
					for (let i = 16; i < len; i += 3) q.add(at(i, s * 4.85, .39), new three.Vector3(.1, 1.1, .1), new three.Quaternion(), white);
					q.beam(at(16, s * 4.85, .69), at(len, s * 4.85, .69), .12, .26, white);
				}
				for (let i = 0; i < 42; i += 3) {
					const x = -side * 3.1;
					post(m + i, x, 2.12, .11, iron);
					for (let h = 0; h < 3; h++) run(m + i, x, 1.1 + .49 * h, .065, .065, 3.1, iron);
					if (i % 6 === 0) clutter(m + i, x * 1.7);
				}
			}
			for (const m of detail?.junctions ?? []) if (m >= start && m < end) {
				box(m, 0, -.15, 24, .2, 6.5, iron);
				for (const side of [-1, 1]) for (let i = 0; i < 4; i++) box(m, side * (1.95 + .87 * i), -.011, .45, .015, 2.7, white);
			}
			for (const [a, b, file, plants] of detail?.surfaces ?? []) {
				if (a >= start && a < end && asphalt) {
					const map = texture(file);
					map.wrapS = map.wrapT = three.ClampToEdgeWrapping;
					ribbon(group, offset, a, b, new three.MeshStandardMaterial({
						map,
						roughness: .93,
						side: three.DoubleSide
					}), true);
					ribbon(group, offset, a, b, asphalt);
				}
				for (const [m, x, r] of plants) if (m >= start && m < end) clutter(m, x, r);
			}
			for (const [m, side, kind] of detail?.fixtures ?? []) if (m >= start && m < end) {
				const x = side * 5.66;
				if (kind === "signal") {
					post(m, x, 5.18, .14, iron);
					cross(m, x, side * 2.56, 5.11, .11, .12, iron);
					const cx = 3.43 * side;
					box(m, cx, 4.74, 1.57, .5, .23, 3490371);
					for (const i of [
						-1,
						0,
						1
					]) {
						const lens = new three.Mesh(new three.CircleGeometry(.168, 20), new three.MeshBasicMaterial({ color: i === -1 ? 4448154 : 1582375 }));
						lens.position.copy(offset(m - .13, cx + i * .49, 4.74));
						lens.lookAt(offset(m - 4, cx + i * .49, 4.74));
						group.add(lens);
						box(m - .24, cx + i * .49, 4.94, .39, .043, .34, iron);
					}
					for (let k = 0; k < 6; k++) box(m, x, .28 + k * .23, .16, .2, .16, k % 2 ? dark : yellow);
				} else if (kind === "grove") for (let i = 0; i < 6; i++) clutter(m + i * 1.8, side * (7.9 + rand() * 1.5), 3 + rand() * 2.4);
				else if (kind === "cones") for (let i = 0; i < 4; i++) {
					const z = m + 1.4 * i;
					box(z, x, .19, .4, .07, .39, dark);
					for (let k = 0; k < 6; k++) box(z, x, .27 + .1 * k, .28 - .042 * k, .1, .28 - .042 * k, k === 3 ? white : 0xd53c26);
				}
				else if (kind === "meter") {
					box(m, x, 1.08, .76, 1.86, .69, 0xeeb331);
					box(m - .36, x, 1.51, .56, .53, .05, dark);
					box(m - .38, x, 1.04, .35, .18, .04, white);
				} else {
					post(m, x, 3.54, .072, iron);
					const parking = kind === "parking", speed = kind === "speed";
					const bg = parking ? 2378112 : speed ? 0xd33b2f : 0xe7e0c8;
					box(m, x, 3.14, .91, 1.02, .15, bg);
					board(m - .095, x, 3.14, parking ? "P" : speed ? "30" : "〒", .85, .89, bg, parking || speed ? "white" : "#cd3223");
					if (parking) board(m - .09, x, 2.33, "← 駐車場", 1.08, .43, 0xf0efea, "#263459");
				}
			}
			if (surface) {
				terrain(group, offset, start, end, texture("land-" + start + ".webp"), surface, has);
				yield;
				const saved = seed;
				for (const [m, x, kind] of data.land ?? []) {
					if (m < start || m >= end) continue;
					if (kind === "tuft") wild?.scatter(m, x, -.55);
					else if (kind === "tree") clutter(m, x, 1.7 + rand() * 1.8);
					else if ([
						"shrub",
						"hedge",
						"sapling",
						"fence",
						"verge"
					].includes(kind)) garden(m, x, kind);
					else {
						if (kind === "driveway") {
							box(m, x, -.55, 5.1, .065, 2.76, 9605260);
							for (const d of [-.68, .68]) box(m + d, x + Math.sign(x) * 1.86, -.46, .14, .12, .54, 0xcecbc0);
						} else for (const d of [-1.4, 1.4]) cross(m + d, x - 2.4, x + 2.4, -.53, .018, .09, white);
						if (kind === "bay") continue;
						const q = new three.Quaternion().setFromRotationMatrix(new three.Matrix4().lookAt(frame(m).right.clone().multiplyScalar(-Math.sign(x)), new three.Vector3(), up));
						cars.push([
							offset(m, x, kind === "driveway" ? -.515 : -.545),
							q,
							Math.floor(m + x)
						]);
						box(m, x, kind === "driveway" ? -.508 : -.535, 3.68, .012, 1.6, 3487029);
					}
				}
				seed = saved;
			}
			for (const [m, side] of detail?.cars ?? []) if (m >= start && m < end) vehicle(m, side * 3.89, -.031, -side, Math.floor(m * 7));
			for (let m = start; m < end; m += 1.5) {
				if ((m - start) % 15 === 0) yield;
				const tunnel = has("tunnel", m), street = has("street_running", m), bridge = has("bridge", m), coast = has("coast", m), deck = has("elevated", m), hall = has("elevated_indoor_terminal", m);
				const fork = detail?.roadExits?.find(([d]) => m >= d && m < d + 21)?.[1];
				const crossing = crossings.some((n) => Math.abs(n - m - .75) < 3.2);
				const station = stations.find((s) => !s.signalOnly && s.m - 61 < m && m < s.m + 10);
				const arm = branches.filter(([a, b]) => m >= a && m <= b);
				const left = Math.min(0, ...arm.map((a) => a[2])), right = Math.max(0, ...arm.map((a) => a[2]));
				const half = (data.gauge + .066) / 2;
				const embedded = street || crossing;
				run(m, 0, -.36, 3.55, .34, 1.54, 0xb5aea6, 4);
				if (wild && !embedded && !deck && !bridge && !tunnel && !station) for (const side of [-1, 1]) {
					if (arm.some((branch) => branch[2] * side > 0)) continue;
					const density = Math.sin(m * .23 + side * 2) + Math.sin(m * .57 + side);
					if (density > -.32 && !crossings.some((c) => Math.abs(c - m) < 5)) {
						wild.scatter(m + .75, side * 1.52, -.19);
						if (density > (has("hills", m) ? .45 : 1.53)) wild.scatter(m + .75, side * 1.52, -.19, true);
					}
				}
				if (!embedded) for (const d of [m, m + .75]) box(d, 0, -.152, 2.12, .13, .216, street ? iron : 9670272);
				for (const side of [-1, 1]) {
					run(m, side * half, -.066, .066, .132, 1.5, 0xa7a59e, 1);
					if (embedded) run(m, side * (half - .08), -.037, .083, .04, 1.5, dark);
				}
				for (const [a, b, x, kind] of arm) {
					const split = (d) => x * three.MathUtils.smoothstep(Math.min(kind === "start" ? 100 : d - a, kind === "siding" ? 100 : b - d), 0, Math.abs(x) > 5 ? 44 : 32);
					const at = split(m), next = split(m + 1.5);
					q.beam(offset(m, at, -.38), offset(m + 1.5, next, -.38), 3.4, .34, data.groundDetail ? 0xb5aea6 : 5789266, data.groundDetail ? 4 : 0);
					for (const side of [-1, 1]) q.beam(offset(m, at + side * half, -.065), offset(m + 1.5, next + side * half, -.065), .066, .13, 0x989795, 1);
					if (Math.abs(at) > .67 && Math.abs(at) < 1.65) {
						run(m, Math.sign(x) * .45, -.04, .05, .07, 1.51, iron, 1);
						run(m, -Math.sign(x) * .45, -.04, .05, .07, 1.51, iron, 1);
					}
					if (kind === "siding" && b - m < 1.5) {
						box(m, x, .55, 1.95, 1.12, .36, iron);
						box(m - .22, x, .87, 1.78, .17, .06, white);
					}
					if (Math.abs(at) > 1) for (const d of [m, m + .75]) box(d, split(d), -.164, 2.1, .125, .2, 8946808);
					q.beam(offset(m, at, 5.04), offset(m + 1.5, next, 5.04), .023, .023, iron);
				}
				run(m, 0, 5.04, .024, .024, 1.5, dark);
				if (!tunnel && !hall) run(m, 0, 5.68, .028, .028, 1.5, iron);
				if (m % 30 === 0 && !tunnel && !hall && !crossing && !station) {
					const x = left - (street ? 5.5 : coast ? 1.3 : 3), z = right + (street ? 5.5 : 3);
					if (!coast && !street && fork !== -1) post(m, x, 6.65, .19, iron);
					if (street) {
						cross(m, x, z, 6.76, .075, .086, iron);
						for (let j = 0; j < 24; j++) q.beam(offset(m, x + j * (z - x) / 24, 6.34 + j % 2 * .42), offset(m, x + (j + 1) * (z - x) / 24, 6.76 - j % 2 * .42), .04, .042, iron);
					}
					if (street) post(m, x, 6.65, .18, iron);
					if (fork !== 1) post(m, z, 6.65, .19, iron);
					cross(m, x, z, 6.34, .15, .18, iron);
					for (const n of coast || fork === -1 ? [z] : fork === 1 ? [x] : [x, z]) q.beam(offset(m, n, 5.25), offset(m, n - Math.sign(n) * 1.28, 6.3), .08, .08, iron);
					box(m, 0, 5.7, .07, 1.3, .07, dark);
				}
				if (station && m % 18 === 0 && !hall) {
					cross(m, left - 3.55, right + 3.55, 5.92, .12, .14, iron);
					for (const x of [left - 3.55, right + 3.55]) post(m, x, 6.06, .145, iron);
				}
				if (m % 6 === 0) box(m, 0, 5.35, .018, .62, .018, dark);
				if (m % 3 === 0) {
					const floor = deck ? -6.9 : -.63;
					for (const s of [-1, 1]) {
						const w = coast && s < 0 ? 15 : 52;
						if (!bridge) run(m, w * s / 2, floor - .7, w + 1, 1.4, 4.6, has("hills", m) ? 6648398 : 9934730);
					}
					if (!deck && !coast && !street && !tunnel && !station && !crossing && !arm.length) {
						const s = rand() > .5 ? -1 : 1;
						if (has("hills", m) || !data.land && rand() < .16) clutter(m, s * (5.9 + rand() * 4));
						for (const side of [-1, 1]) if (side !== fork) {
							const x = side * 2.5;
							const low = Math.cos(m * .052 + side) > .15;
							const top = low ? .02 : .79;
							run(m, x, (top - .66) / 2, .15, top + .66, 3.08, 0xd0ccc4, 3);
							run(m, x, top, .21, .07, 3.09, 0xb1b1a9);
							if (low) {
								post(m, x, .88, .055, iron);
								post(m + 3, x, .88, .055, iron);
								for (const h of [.19, .79]) run(m, x, h, .042, .045, 3.08, 8095366, 1);
							}
							run(m, side * 2.08, -.33, .36, .43, 3.03, 8750205);
							run(m, side * 2.08, -.099, .38, .057, 2.94, 0xa3a199);
						}
					}
				}
				if (has("hills", m) && m % 6 === 0) for (const side of [-1, 1]) {
					if (coast && side < 0) continue;
					const x = side * (arm.length || station ? 15 : 10);
					box(m, x, 1.3, 8, 5.5, 6.5, 6448729, 3);
					clutter(m, x);
					clutter(m + 2, x + side * 3);
				}
				if (tunnel) {
					if (spans.tunnel.some(([l, r]) => m - l < 1.5 || r - m < 1.5)) {
						const edge = spans.tunnel.some(([l]) => m - l < 1.5) ? m - .4 : m + 1.8;
						for (let i = 0; i < 24; i++) {
							const point = (a) => offset(edge, 3.55 * Math.cos(a * Math.PI / 24), 3.34 + 3.55 * Math.sin(a * Math.PI / 24));
							q.beam(point(i), point(i + 1), 1.08, .78, i % 3 ? 7827558 : 0x998b7b);
						}
						for (const side of [-1, 1]) box(edge, side * 3.57, 1.42, .83, 4, 1.1, 0xb6ae9d, 3);
					}
					box(m, 0, 8.05, 15, 2.95, 2.48, 7172190, 3);
					if (m % 3 === 0) for (const x of [
						-6,
						-3,
						0,
						3,
						6
					]) q.add(offset(m, x, 9.2 + rand() * 1.2), new three.Vector3(7, 6, 1), new three.Quaternion().setFromAxisAngle(up, rand() * 3), 0xd0dcbd, 2);
					for (const side of [-1, 1]) box(m, side * 6.5, 3, 6, 8.5, 2.2, 6579548, 3);
					if (m % 3 === 0) {
						for (const side of [-1, 1]) clutter(m, side * 5.9);
						for (let i = 0; i < 6; i++) q.add(offset(m, rand() * 12 - 6, 10 + rand() * 3), new three.Vector3(8, 8, 1), new three.Quaternion().setFromAxisAngle(up, rand() * 6), 0xbccc87, 2);
					}
				}
				if (street) {
					const junction = detail?.junctions.some((d) => Math.abs(d - m - .75) < 3.6);
					if (!asphalt) run(m, 0, -.059, 2.84, .063, 1.55, 0xbd965f);
					for (const s of [-1, 1]) {
						run(m, s * (half + .08), -.018, .067, .018, 1.53, iron);
						run(m, s * 1.44, -.016, .105, .016, 1.15, white);
						if (!junction) {
							run(m, s * 5.16, .01, .18, .12, 1.6, 0xb3b1a9);
							run(m, s * 5.75, .04, 1.35, .21, 1.82, 0xb6afa3);
							if (m % 9 === 0) box(m, 4.94 * s, -.018, .22, .02, .68, dark);
						}
						if (m % 9 === 0 && !junction && rand() < .27) {
							box(m, s * 5.8, .41, .72, .57, .45, 8347726);
							for (let j = 0; j < 4; j++) q.add(offset(m, s * 5.8, .99), new three.Vector3(1.24, 1.36, 1), new three.Quaternion().setFromAxisAngle(up, .73 * j), 0x9bca83, 2);
						}
						for (let j = 0; j < (s > 0 ? 7 : 3); j++) {
							const height = (p) => 6.8 + j * .34 - .46 * Math.sin(Math.PI * (p % 30) / 30);
							const x = (5.22 + j % 3 * .17) * s;
							q.beam(offset(m, x, height(m)), offset(m + 1.5, x, height(m + 1.5)), .031, .031, dark);
						}
						if (m % 30 === 0) {
							box(m, 5.5 * s, 5.2, .43, .91, .54, 9080974, 1);
							box(m, 5.5 * s, 7.75, .18, 2.53, .18, iron);
							for (const h of [
								6.8,
								7.82,
								8.84
							]) cross(m, 4.94 * s, 6 * s, h, .08, .09, dark);
						}
					}
				}
				if (embedded) {
					box(m + .75, 0, -.132, street ? 10.8 : 24, .19, street ? 1.94 : 2.55, 6711403);
					if (crossing && coast) {
						run(m, 0, -.055, 4.5, .059, 1.54, 0xbf8142);
						for (const x of [-1.93, 1.93]) run(m, x, -.015, .18, .019, 1.55, yellow);
					}
				}
				if (deck || bridge) {
					run(m, 0, -.99, 5.4, 1.42, 1.66, bridge ? 4483936 : 0x989996);
					if (m % 15 === 0) box(m, 0, -4, 2.2, 6, 1.8, 8948100);
					for (const s of [-1, 1]) {
						if (station) continue;
						run(m, s * 2.37, .44, .2, 1.48, 1.62, bridge ? 5605239 : 0xb5b4ad);
						run(m, s * 2.37, 1.26, .15, .14, 1.6, iron);
					}
				}
				if (coast) {
					if (!station) for (let i = 0; i < 4; i++) run(m, right + 2.65 - i * .18, 6.73 + i * .23, .026, .026, 1.51, dark);
					if (!station && !crossing) {
						const x = right + 2.76;
						const terrace = has("terrace", m), tall = has("coastWall", m);
						const top = terrace ? .62 : tall ? 2.14 : 1.02;
						run(m, x, (top - .78) / 2, .37, top + .78, 1.68, 9144706, 3);
						run(m, x, top, .47, .13, 1.62, 0xb5b3ac);
						if (terrace) {
							for (let j = 0; j < 6; j++) post(m + j * .25, x, 1.86, .035, 8750470);
							run(m, x, 1.89, .09, .08, 1.56, iron);
							run(m, 6.2, 1, .5, 4.2, 1.86, 0xc2b9a4, 3);
						} else if (tall) {
							run(m, x + 1.61, 1.25, 3.03, 2.45, 1.79, 6713412);
							if (m % 3 === 0) clutter(m, x + 2.63);
							for (let j = 0; j < 4; j++) q.add(offset(m + j * .43, x + .38 + rand() * .35, 2.73 + rand() * .7), new three.Vector3(2.33, 2.12, 1), new three.Quaternion().setFromAxisAngle(up, rand() * 3), 0xabcf75, 2);
						} else if (m % 6 === 0 && rand() < .52) clutter(m, x + 3.2);
					}
					run(m, -8.05, -.5, 10.3, .34, 1.54, 9014156, 5);
					for (const x of [
						-3.2,
						-7.95,
						-12.6
					]) run(m, x, -.32, .12, .02, 1.64, x === -7.95 ? yellow : white);
					if (m % 3 === 0 && !crossing) for (const x of [-2.4, -13.45]) post(m, x, 1.12, .09, iron);
					if (m % 42 === 0 && !crossing) {
						post(m, -3.53, 7.4, .14, 0xbdbdb8);
						cross(m, -5.13, -3.53, 7.39, .12, .25, iron);
						box(m, -4.94, 7.3, .79, .12, .3, white);
					}
					if (!crossing) for (const x of [-2.4, -13.45]) for (const h of [
						.22,
						.53,
						.94
					]) run(m, x, h, .11, .14, 1.57, x === -2.4 ? 5330773 : white);
					run(m, -14, -6, 1.9, 11.8, 2.5, 7961719);
					if (m % 15 === 0 && !crossings.some((d) => Math.abs(m - d) < 11)) {
						const x = rand() > .45 ? -5.8 : -10.3;
						vehicle(m, x, -.33, x < -8 ? 1 : -1, Math.floor(m / 15));
					}
				}
				if (hall) {
					for (const side of [-1, 1]) run(m, side * 6.1, .38, 4, .99, 1.95, 0xe0ddcd);
					if (m % 6 === 0) for (const side of [-1, 1]) box(m, side * 2.8, 6.7, .2, .11, 5.7, 0xfffaf0);
				}
				if (tunnel || hall) {
					const r = hall ? 7.6 : 3.22;
					for (const s of [-1, 1]) run(m, s * r, 1.35, .34, 4.2, 1.95, hall ? 0xcbc7b9 : 4473406);
					for (let j = 0; j < 16; j++) {
						const xy = (i) => offset(m + .75, r * Math.cos(i * Math.PI / 16), 3.38 + (hall ? 4 : r) * Math.sin(i * Math.PI / 16));
						if (tunnel && m % 6 === 0) q.beam(xy(j), xy(j + 1), .26, .41, 8223602);
						q.beam(xy(j), xy(j + 1), 2.12, .22, hall ? j % 4 === 2 ? 0xeaf5f5 : 0xbebbad : 3881269);
					}
					if (m % 6 === 0) for (const s of [-1, 1]) box(m, s * (hall ? 4 : 2.75), 3.18, .16, .14, 2.7, 0xffedbb);
				}
			}
			for (const m of crossings) if (m >= start && m < end) for (const side of [-1, 1]) {
				if (has("coast", m)) {
					const z = m + side * 4.3;
					for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) box(z + .17 * k, -3.98, .015 + j * .183, .61, .182, .17, (k + j) % 2 ? white : 0xbb3342);
					box(z + .255, -3.98, .72, .68, .12, .73, yellow);
					box(m + side * 3.6, side * 2.4, .51, .59, 1.16, .64, 7829872, 1);
					box(m - 3 * side, side * 2.45, 2.63, .89, .53, .22, dark);
				}
				post(m - 3 * side, side * 2.45, 3.85, .13, dark);
				for (let j = 0; j < 7; j++) box(m - 3 * side, side * 2.45, j * .46 + .18, .15, .22, .15, yellow);
				for (const k of [-1, 1]) q.beam(offset(m - 3 * side, side * 2.45 - .45, 3.41 - k * .45), offset(m - 3 * side, side * 2.45 + .45, 3.41 + k * .45), .13, .1, yellow);
				for (const k of [-.19, .19]) {
					const x = side * 2.45 + k, z = m - 3 * side;
					box(z, x, 2.63, .35, .36, .28, dark);
					box(z - .18, x, 2.82, .34, .053, .28, dark);
				}
			}
			for (const s of stations) {
				if (s.signalOnly || s.m < start || s.m >= end) continue;
				const [side, len, w, kind] = platforms[s.code];
				const color = kind === "timber" ? 5848622 : kind === "green" ? green : 7699835;
				const sides = kind === "hall" || kind === "terminal" || side === -1 && branches.some(([l, r, , type]) => type === "loop" && s.m > l && s.m < r) ? [side, -side] : [side];
				for (const dir of sides) {
					const edge = dir === side || kind === "hall" ? 1.55 : 1.55 + (branches.find(([l, r]) => s.m > l && s.m < r)?.[2] ?? 0);
					const center = dir * (edge + w / 2);
					for (let i = 0; i < len; i += 2) {
						const m = s.m + 5 - i;
						box(m, center, .12, w, 1.58, 2.12, 9079685, 8);
						box(m, center, .922, w, .08, 2.09, 0xdad7cd, 6);
						box(m, dir * (edge + .33), .969, .31, .035, 2.05, yellow, 7);
						box(m, dir * (edge + .073), .967, .11, .024, 2.05, white);
						if (kind === "coast") {
							box(m, center - dir * (w / 2 + .13), 4.16, .14, .25, 2.04, 5721407);
							box(m, center + dir * (w / 2 - .19), 3.22, .1, 1.94, 2.04, 7432540);
							for (let j = 0; j < 6; j++) box(m - .82 + j * .33, dir * (edge + .33), .992, .25, .017, .049, 0xd68f20);
							if (i % 8 === 0) {
								box(m, center + dir * .9, 2.68, .14, 1.41, 1.04, white);
								box(m, center + dir * .81, 2.74, .04, 1.12, .81, i % 16 === 0 ? 3439246 : 4417367);
							}
						}
						if (i % 6 === 0) {
							box(m, center + dir * .5, 2.56, .14, 3.17, .14, color);
							box(m, center, 4.03, w + .22, .16, .16, color);
							if (kind !== "hall") box(m, center, 3.92, .12, .09, 2.85, white);
						}
						if (i % 6 === 0 && kind !== "hall") {
							q.beam(offset(m, center + dir * .5, 3.18), offset(m, center - dir * (w / 2), 4.02), .12, .14, color);
							q.beam(offset(m, center + dir * .5, 3.33), offset(m, center + dir * (w / 2), 4.02), .12, .14, color);
						}
						if (kind !== "hall") box(m, center, 4.26, w + .42, .24, 2.13, kind === "timber" ? 4209463 : 6714229);
						if (kind !== "island") {
							box(m, dir * (edge + w - .09), 1.6, .12, 1.36, 2.12, kind === "green" ? green : 0xbbc0bd);
							if (i % 4 === 0) box(m, dir * (edge + w - .09), 2.76, .11, 2.7, .11, color);
						}
						if (i % 18 === 6) box(m, center + dir * .64, 1.39, .53, .18, 2.52, green);
					}
					if (dir === side) for (const k of [8, Math.max(15, len - 9)]) sign(group, s, frame(Math.max(0, s.m - k)), dir);
				}
				if (kind === "hall") {
					box(s.m + 14, 0, 3.55, 15.6, 8, .6, 0xcfc3ab);
					for (let i = -5; i <= 5; i++) box(s.m + 13.6, i * 1.24, 2.15, 1.08, 2.4, .18, 4675676);
					for (let i = -4; i <= 4; i++) box(s.m + 12, i * 1.5, 1.25, .51, .91, 1.22, green);
					cross(s.m + 13, -7, 7, 4.15, .38, .18, green);
					box(s.m + 10, 0, .66, 2.1, 1.23, .41, green);
					cross(s.m + 9.6, -.96, .96, 1.18, .21, .17, white);
				}
			}
			const glazing = new WindowBatch();
			const uv = [], finish = [];
			const faces = [], colors = [];
			const tri = (a, b, c, color, roofFace = false) => {
				faces.push(...a, ...b, ...c);
				if (walls && roofFace) {
					uv.push(0, 0, 1, 0, 0, 1);
					finish.push(-1, 0, -1, 0, -1, 0);
				}
				const rgb = new three.Color(color).toArray();
				colors.push(...rgb, ...rgb, ...rgb);
			};
			for (const home of stacks.get(key) ?? []) {
				yield;
				const [m, h, tint, coords, matched] = home;
				const finishIndex = finishes.indexOf(finishByHome.get(home) ?? "p");
				const phase = Math.abs(coords[0] * .317 + coords[1] * .613) % 1;
				let perimeter = 0;
				const front = fronts.get(home);
				const profile = styles.get(home);
				const streetLot = has("street_running", m) || !!front;
				const label = windowLabels.get(home);
				const windowKind = label && windowTypes["pblvsw".indexOf(label[0].toLowerCase())] || profile?.[0] || "pair";
				const sash = label?.[1] ?? "-";
				const track = frame(m).center;
				const base = track.y - (has("elevated", m) ? 6.9 : .74);
				const tinting = front?.[0] || tint || [
					0xccc6b9,
					0xe6e0d8,
					0xb2bac3,
					0xd0b7a0,
					0xb7afa2,
					0xd6cbb7
				][Math.floor(rand() * 6)];
				const roof = [
					5855577,
					4345433,
					9460816,
					7634304
				][Math.floor(rand() * 4)];
				const ring = [];
				for (let n = 0; n < coords.length; n += 2) ring.push(new three.Vector2(coords[n], coords[n + 1]));
				const winding = three.ShapeUtils.isClockWise(ring) ? 1 : -1;
				const pt = (i, y) => [
					ring[i].x,
					base + y,
					ring[i].y
				];
				const high = Math.min(54, h);
				const floors = Math.max(1, Math.round(high / 3.25));
				const glass = matched ? 3757412 : [
					5202280,
					6583934,
					3754067
				][Math.floor(rand() * 3)];
				const originalPitch = streetLot ? windowKind === "wide" ? 4 : windowKind === "small" ? 2.1 : 2.45 + rand() * 1.12 : 2.2 + rand() * 1.7;
				const pitch = windowKind === "wide" ? 3.9 : windowKind === "vertical" ? 2.05 : windowKind === "small" ? 2.45 : originalPitch;
				let signed = false;
				for (let i = 0; i < ring.length; i++) {
					const j = (i + 1) % ring.length;
					const a = pt(i, -3), b = pt(j, -3), c = pt(j, high), d = pt(i, high);
					if (walls) {
						const u = perimeter;
						perimeter += ring[i].distanceTo(ring[j]);
						uv.push(u, -3, perimeter, -3, perimeter, high, u, -3, perimeter, high, u, high);
						for (let k = 0; k < 6; k++) finish.push(finishIndex, phase);
					}
					tri(a, b, c, tinting);
					tri(a, c, d, tinting);
					const v = new three.Vector3(...d), z = new three.Vector3(...c);
					const mid = v.clone().lerp(z, .5);
					const normal = z.clone().sub(v).normalize().cross(up);
					const toward = track.clone().sub(mid);
					toward.y = 0;
					const dist = toward.length();
					const outerNormal = normal.clone().multiplyScalar(winding);
					const facing = outerNormal.dot(toward) / Math.max(.01, dist);
					if (dist > 52) continue;
					if (facing < .075) {
						const span = v.distanceTo(z);
						if (dist < 25 && span > 3 && Math.abs(outerNormal.dot(frame(m).forward)) > .73 && facing > -.85) {
							const bays = Math.min(4, Math.max(1, Math.floor(span / 4)));
							for (let f = 1; f < Math.min(5, floors); f++) for (let col = 0; col < bays; col++) {
								const center = (col + .48) / bays;
								const half = Math.min(.74 / span, .24 / bays);
								const edge = (t) => v.clone().lerp(z, t).setY(base + (f + .58) * high / floors);
								glazing.add(edge(center - half), edge(center + half), outerNormal, 1.08, "pair", phase, sash, glass);
							}
						}
						continue;
					}
					const n = Math.min(24, Math.floor(v.distanceTo(z) / pitch));
					let entry = -1;
					if (!n) continue;
					if (streetLot && dist < 18 && high > 4 && v.distanceTo(z) > 3) {
						const outer = normal.clone().multiplyScalar(normal.dot(toward) < 0 ? -1 : 1);
						const rim = (t, y) => v.clone().lerp(z, t).setY(base + y).addScaledVector(outer, .044);
						for (let k = 0; k < 3; k++) q.beam(rim(0, high - .14 * k), rim(1, high - .14 * k), .14, .047, 8748918);
						if (m % 3 === 0) for (let k = 0; k < Math.min(58, high * 5 - 14); k++) q.beam(rim(0, 3.2 + k * .18), rim(1, 3.2 + k * .18), .029, .011, 9275520);
					}
					if (!streetLot && dist < 22 && high > 2.7 && v.distanceTo(z) > 3.2 && Math.abs(normal.dot(toward)) > dist * .52 && !has("elevated", m)) {
						const outer = normal.clone().multiplyScalar(normal.dot(toward) < 0 ? -1 : 1);
						const edge = (t, h, out) => v.clone().lerp(z, t).setY(base + h).addScaledVector(outer, out);
						const trim = matched ? 6512472 : 8948615;
						q.beam(edge(0, .41, .04), edge(1, .41, .04), .14, .38, 9013120);
						q.beam(edge(0, high - .14, .1), edge(1, high - .14, .1), .28, .13, trim, 1);
						const pipe = m % 2 < 1 ? .035 : .965;
						if (n >= 2 && dist > 4.6 && !has("bridge", m)) {
							entry = pipe < .5 ? n - 1 : 0;
							const centre = (entry + .5) / n;
							const step = 1 / v.distanceTo(z);
							const panel = (h, w, depth, height, out, col) => q.beam(edge(centre - .5 * w * step, h, out), edge(centre + .5 * w * step, h, out), depth, height, col);
							panel(1.2, 1.12, .14, 2.1, .075, 4671042);
							panel(1.18, .96, .065, 1.99, .165, Math.floor(m) % 2 ? 7755074 : 5396571);
							panel(1.53, .69, .044, .61, .212, 3161667);
							panel(2.35, 1.52, .77, .11, .32, 6907999);
							panel(.21, 1.38, .63, .23, .31, 0xbfbcb0);
							panel(1.03, .24, .06, .055, .22, 0xd8d5c5);
						}
						q.beam(edge(pipe, .21, .12), edge(pipe, high - .12, .12), .09, .09, trim, 1);
						for (let y = .65; y < high; y += 2.9) q.beam(edge(pipe, y, .04), edge(pipe, y, .195), .125, .048, 5328712);
						if (dist > 5 && Math.floor(m) % 4 !== 0) {
							const t = pipe < .5 ? .2 : .8, half = .41 / v.distanceTo(z);
							const fixture = (h, out, w, height, color) => q.beam(edge(t - half, h, out), edge(t + half, h, out), w, height, color);
							fixture(.66, .22, .37, .58, 0xd4d2c6);
							fixture(.27, .22, .39, .23, 6579817);
							for (let row = 0; row < 7; row++) fixture(.49 + row * .054, .415, .02, .024, 6448994);
							q.beam(edge(t, .89, .08), edge(t, 1.32, .08), .046, .045, 0xdad4c8);
						}
					}
					const shop = streetLot && (front || profile?.[1] !== "house") && dist < 16 && Math.abs(normal.dot(toward)) > dist * .48;
					if (shop) {
						if (normal.dot(toward) < 0) normal.negate();
						const edge = (r, y, out) => v.clone().lerp(z, r).setY(base + y).addScaledVector(normal, out);
						const strip = (y, out, w, h, c) => q.beam(edge(0, y, out), edge(1, y, out), w, h, c);
						const canopy = front?.[1] ?? [
							7885895,
							7830136,
							5656393,
							4544348
						][Math.floor(rand() * 4)];
						if (front) for (let j = 0; j < 3; j++) strip(3.05 + j * .09, 1.04, .02, .02, white);
						const kind = front?.[3] ?? profile?.[1] ?? (pitch > 3.38 ? "shutter" : pitch < 2.7 ? "wood" : "glass");
						if (kind === "glass") glazing.add(edge(0, 1.86, .05), edge(1, 1.86, .05), normal, 2.35, "store", phase, "-", 3425098);
						else strip(1.86, .065, .16, 2.35, kind === "shutter" ? 0xaea99e : 3425098);
						strip(3.28, .49, .99, .19, canopy);
						strip(3.14, .98, .09, .41, canopy);
						strip(2.95, .99, .1, .047, white);
						if (kind === "shutter") for (let j = 0; j < 15; j++) strip(.84 + j * .14, .155, .043, .029, 8091504);
						const bays = kind === "wood" ? Math.ceil(v.distanceTo(z) / .22) : n * 2;
						for (let j = 0; j <= bays; j++) q.add(edge(j / bays, 1.89, .17), new three.Vector3(.094, 2.33, .094), new three.Quaternion(), kind === "wood" ? 5519914 : 0xbbb9b2);
						if (kind === "glass") {
							strip(1.06, .18, .09, .53, canopy);
							strip(2.62, .18, .12, .07, white);
						}
						if (v.distanceTo(z) > 4) {
							const end = edge(.93, 3.89, .26);
							q.add(end, new three.Vector3(.82, .61, .58), new three.Quaternion(), 0xd1cbc0);
							for (let k = 0; k < 6; k++) q.beam(edge(.86, 3.67 + k * .075, .59), edge(.99, 3.67 + k * .075, .59), .05, .027, iron);
							q.beam(edge(.98, 1, .27), edge(.98, high - .23, .27), .082, .082, 9999497);
						}
						if (kind === "glass") {
							const t = .38;
							for (let k = 0; k < 3; k++) q.beam(edge(t, 1.08 + k * .48, .24), edge(.5700000000000001, 1.08 + k * .48, .24), .13, .16, [
								white,
								7902360,
								0xb69668
							][k]);
							q.beam(edge(.19, 1.44, .25), edge(.19, 2.03, .25), .05, .055, white, 1);
						}
						if (front && kind === "shutter") for (let k = 0; k < 4; k++) strip(3.57 + k * .11, .18, .09, .04, 9537141);
						if (front?.[2] && !signed) {
							const corner = edge(frame(m).forward.dot(z.clone().sub(v)) > 0 ? .08 : .92, 3.74, .82);
							const road = frame(m);
							const delta = corner.sub(road.center);
							const at = m + delta.dot(road.forward), x = delta.dot(road.right);
							box(at, x, 3.05, 1.52, .59, .18, canopy);
							const faceSign = board(at - .105, x, 3.05, front[2], 1.43, .48, canopy, "white");
							box(at, x, 3.97, .13, 1.33, .13, iron);
							const wallText = faceSign.clone();
							wallText.position.copy(edge(.5, 3.16, 1.064));
							wallText.lookAt(edge(.5, 3.16, 2));
							wallText.scale.set(Math.min(2.6, v.distanceTo(z) * .45), .83, 1);
							group.add(wallText);
							board(at - .1, x, 4.65, front[2], 1.61, .51, 0xf1eee3, "#753339");
							signed = true;
						}
					}
					if (dist < 30) q.beam(v, z, .27, .22, roof);
					for (let floor = shop ? 1 : 0; floor < Math.min(floors, 8); floor++) {
						const y = (floor + .56) * high / floors;
						for (let win = 0; win < n; win++) {
							if (floor === 0 && win === entry) continue;
							const kind = windowKind === "balcony" && floor === 0 ? "pair" : windowKind === "small" && floor > 0 && !label?.startsWith("S") && (win + 1) % 3 !== 0 ? "pair" : windowKind;
							const width = kind === "vertical" ? .29 : kind === "small" ? .42 : kind === "wide" ? .82 : kind === "balcony" ? .77 : .56 + phase * .12;
							const sill = Math.min(high / floors * .35, kind === "small" ? .42 : kind === "vertical" ? .86 : kind === "balcony" ? .92 : kind === "lattice" ? .62 : .71);
							const midY = y + (kind === "small" ? .22 : kind === "balcony" ? -.15 : 0);
							const halfWidth = Math.min(width / 2, (kind === "small" ? .61 : kind === "wide" ? 1.85 : 1.28) * n / v.distanceTo(z));
							const p = v.clone().lerp(z, (win + .5 - halfWidth) / n).setY(base + midY);
							const e = v.clone().lerp(z, (win + .5 + halfWidth) / n).setY(base + midY);
							const pane = (t, h, d) => p.clone().lerp(e, t).addScaledVector(up, h).addScaledVector(outerNormal, d);
							glazing.add(p, e, outerNormal, sill * 2, kind, phase, sash, glass);
							if (dist < 28) {
								const trim = sash === "d" || sash !== "f" && phase <= .48 ? 4931899 : 0xe1dcd2;
								q.beam(pane(0, -sill, .09), pane(1, -sill, .09), .26, .085, trim);
								if (floor > 0 && windowKind === "balcony") {
									q.beam(pane(0, -sill, .39), pane(1, -sill, .39), .95, .14, 0xb7ac9d);
									q.beam(pane(0, .06, .82), pane(1, .06, .82), .075, .066, dark);
									for (let i = 0; i <= 10; i++) q.add(pane(i / 10, -.42, .82), new three.Vector3(.04, .94, .04), new three.Quaternion(), dark);
								} else if (streetLot || dist < 14) q.beam(pane(0, sill + .09, .11), pane(1, sill + .09, .11), .28, .065, trim);
							}
						}
					}
				}
				if (high < 10.5 && ring.length === 4 && !has("street_running", m)) {
					const peak = ring.reduce((sum, p) => sum.add(p), new three.Vector2()).multiplyScalar(.25);
					for (let i = 0; i < 4; i++) tri(pt(i, high), pt((i + 1) % 4, high), [
						peak.x,
						base + high + 1.34,
						peak.y
					], roof, true);
				}
				for (const [a, b, c] of three.ShapeUtils.triangulateShape(ring, [])) tri(pt(a, high), pt(b, high), pt(c, high), roof, true);
			}
			if (faces.length) {
				const g = new three.BufferGeometry();
				g.setAttribute("position", new three.Float32BufferAttribute(faces, 3));
				g.setAttribute("color", new three.Float32BufferAttribute(colors, 3));
				g.computeVertexNormals();
				if (walls) {
					g.setAttribute("uv", new three.Float32BufferAttribute(uv, 2));
					g.setAttribute("finish", new three.Float32BufferAttribute(finish, 2));
				}
				const mesh = new three.Mesh(g, exterior);
				mesh.castShadow = mesh.receiveShadow = true;
				group.add(mesh);
			}
			yield;
			glazing.flush(group);
			yield;
			q.flush(group, bed);
			wild?.flush();
			scene.add(group);
			trafficBatch(group, fleet, cars);
			return group;
		}
		const horizon = new three.Group();
		if (data.island) {
			const [, , radius, h] = data.island;
			const geo = new three.SphereGeometry(1, 32, 12);
			for (let i = 0; i < 18; i++) {
				const t = i / 17, rise = Math.sin(Math.PI * t) ** .5;
				const mound = new three.Mesh(geo, new three.MeshBasicMaterial({
					color: [
						7637896,
						7702154,
						7506310
					][i % 3],
					fog: false
				}));
				mound.scale.set(radius * .21, h * (.22 + .72 * rise + .08 * Math.sin(i * 4)), radius * .18);
				mound.position.set((t - .5) * radius * 1.56, 0, (t - .5) * radius * 1.16);
				horizon.add(mound);
			}
			for (const [y, w, height] of [
				[
					h * 1.35,
					6,
					h * .94
				],
				[
					h * 1.72,
					18,
					9
				],
				[
					h * 1.9,
					2,
					16
				]
			]) {
				const tower = new three.Mesh(unit, new three.MeshBasicMaterial({
					color: 9346723,
					fog: false
				}));
				tower.scale.set(w, height, w);
				tower.position.y = y;
				horizon.add(tower);
			}
			scene.add(horizon);
		}
		if (spans.coast?.length) {
			const sea = new three.Mesh(new three.PlaneGeometry(23e3, 23e3), new three.ShaderMaterial({
				vertexShader: "varying vec3 world;void main(){world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}",
				fragmentShader: `varying vec3 world;
        void main(){
          vec2 v=world.xz;
          float ripple=sin(v.x*3.7+sin(v.y*1.8))+sin(v.y*5.3+sin(v.x*2.2));
          float d=distance(world,cameraPosition);
          vec3 water=mix(vec3(.018,.18,.225),vec3(.09,.27,.34),smoothstep(18.,180.,d));
          water+=vec3(.11,.13,.14)*smoothstep(1.15,2.,ripple)*(1.-smoothstep(30.,180.,d));
          gl_FragColor=vec4(mix(water,vec3(.51,.63,.72),smoothstep(180.,900.,d)),1.);
          #include <colorspace_fragment>
        }`
			}));
			sea.rotation.x = -Math.PI / 2;
			scene.add(sea);
		}
		scene.background = sky;
		scene.backgroundBlurriness = .012;
		const gates = crossings.flatMap((m) => [-1, 1].map((side) => gate(scene, offset, m, side, side * 3.18, 3, .87, (k) => offset(m - 3 * side - .17, side * 2.45 + k * .19, 2.63))));
		let template;
		const meets = car ? branches.filter((b) => b[3] === "loop").map(([a, b, x]) => {
			const stop = stations.find((s) => s.m > a && s.m < b);
			stop.reverseM = reverseMarker(a, b, stop.m, 50.4);
			const trains = Array.from({ length: 4 }, () => new three.Group());
			scene.add(...trains);
			return (m, op) => {
				const wait = op && op.target > a && op.target < b ? op.dwell : 0;
				const sign = op?.sign ?? 1;
				const duration = Math.min(stop.dwell ?? 20, 32);
				const active = wait > 0 && wait <= duration;
				const head = (sign > 0 ? b : a) + sign * (64 - (1 - wait / duration) * (b - a + 160));
				trains.forEach((car, i) => {
					car.visible = active && Math.abs(stop.m - m) < 500;
					if (!car.visible) return;
					template ??= Array.from({ length: 4 }, (_, j) => car(sign > 0 ? stations[0].name : stations.at(-1).name, j));
					if (!car.children.length) car.add(template[i].clone());
					const p = head + sign * i * 12.6;
					const side = (v) => x * three.MathUtils.smoothstep(Math.min(v - a, b - v), 0, Math.abs(x) > 5 ? 44 : 32);
					car.position.copy(offset(p, side(p), .93));
					car.lookAt(offset(p - 3 * sign, side(p - 3 * sign), .93));
					if (i === 3) car.rotateY(Math.PI);
				});
				return active ? head : void 0;
			};
		}) : [];
		const queue = sectionQueue(section, (k, group) => cache.set(k, group));
		let previous = -1;
		return (distance, op) => {
			if (data.island) {
				horizon.visible = has("coast", distance);
				if (horizon.visible) {
					const [x, z] = data.island, eye = frame(distance).at(0, 2.55);
					const dest = new three.Vector3(x, 0, z);
					const scale = Math.min(.85, 700 / eye.distanceTo(dest));
					horizon.scale.setScalar(scale);
					horizon.position.copy(eye).lerp(dest, scale);
				}
			}
			let opposing;
			for (const fn of meets) opposing = fn(distance, op) ?? opposing;
			for (const update of gates) update(distance, op, opposing);
			const id = Math.floor(distance / width);
			if (previous !== id) {
				previous = id;
				const nearby = (k) => k >= id - 2 && k <= id + 4;
				for (const [k, obj] of cache) obj.visible = nearby(k);
				queue.retain(nearby);
				for (const delta of [
					0,
					1,
					-1,
					2,
					-2,
					3,
					4
				]) {
					const k = id + delta;
					if (k < 0 || k * width >= length || cache.has(k)) continue;
					queue.request(k, Math.abs(delta) <= 1);
				}
			}
			queue.update();
			plants.update(distance);
		};
	}
	exports.mount = mount;
	exports.setAssetBase = setAssetBase;
	return exports;
})({}, THREE);

authored.setAssetBase(base); return authored.mount(scene, context)
}
