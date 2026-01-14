const flock = [];
let alignStrength = 1.5;
let cohesionStrength = 1.0;
let separationStrength = 2.0;

// Serial bridge
let bridge;
let sensor1Value = 0;
let sensor2Value = 0;
let sensor3Value = 0;

// Data collection
let dataLog = [];
let sessionStartTime;
let sessionActive = false;
let dataCollectionInterval = 100; // Log data every 100ms
let lastDataLogTime = 0;

// End zone (goal)
let endZone = {
  x: 0,
  y: 0,
  radius: 100,
  active: true
};

// Participant identifiers
const participants = {
  1: { name: "Participant 1", color: [255, 100, 100] },
  2: { name: "Participant 2", color: [100, 255, 100] },
  3: { name: "Participant 3", color: [100, 100, 255] }
};

function setup() {
  createCanvas(windowWidth, windowHeight);
  
  // Initialize serial bridge
  bridge = new SerialBridge();
  bridge.onData('arduino_1', (data) => {
    let values = data.trim().split(",");
    if (values.length >= 3) {
      sensor1Value = int(values[0]);
      sensor2Value = int(values[1]);
      sensor3Value = int(values[2]);
    }
  });

  // Create boids 
  for (let i = 0; i < 300; i++) {
    flock.push(new Boid());
  }

  // Set initial end zone
  randomizeEndZone();

  // UI buttons
  createButton('Start Session').position(20, 20).mousePressed(startSession);
  createButton('End Session').position(140, 20).mousePressed(endSession);
  createButton('Export Data').position(250, 20).mousePressed(exportData);
  createButton('New End Zone').position(360, 20).mousePressed(randomizeEndZone);
}

function draw() {
  background(0);

  // Map sensor values to boid parameters
  alignStrength = map(sensor1Value, 0, 1023, 0, 3);
  cohesionStrength = map(sensor2Value, 0, 1023, 0, 3);
  separationStrength = map(sensor3Value, 0, 1023, 0, 3);

  // Draw end zone
  if (endZone.active) {
    noFill();
    stroke(255, 200, 0, 100);
    strokeWeight(3);
    circle(endZone.x, endZone.y, endZone.radius * 2);
    
    fill(255, 200, 0, 50);
    noStroke();
    circle(endZone.x, endZone.y, endZone.radius * 2);
    
    fill(255, 200, 0);
    noStroke();
    textAlign(CENTER);
    textSize(16);
    text("TARGET", endZone.x, endZone.y);
  }

  // Update and display boids
  for (let boid of flock) {
    boid.edges();
    boid.flock(flock);
    boid.update();
    boid.show();
  }

  // Calculate flock metrics
  let flockCenter = calculateFlockCenter();
  let distanceToGoal = dist(flockCenter.x, flockCenter.y, endZone.x, endZone.y);
  let boidsInZone = countBoidsInZone();

  // Collect data at intervals
  if (sessionActive && millis() - lastDataLogTime > dataCollectionInterval) {
    logData(flockCenter, distanceToGoal, boidsInZone);
    lastDataLogTime = millis();
  }

  // Display UI info
  displayInfo(flockCenter, distanceToGoal, boidsInZone);

  // Check if goal is reached
  if (boidsInZone > flock.length * 0.7) { // 70% of boids in zone
    if (endZone.active) {
      endZone.active = false;
      setTimeout(randomizeEndZone, 2000); // New zone after 2 seconds
    }
  }
}

function calculateFlockCenter() {
  let centerX = 0;
  let centerY = 0;
  for (let boid of flock) {
    centerX += boid.position.x;
    centerY += boid.position.y;
  }
  centerX /= flock.length;
  centerY /= flock.length;
  return { x: centerX, y: centerY };
}

function countBoidsInZone() {
  let count = 0;
  for (let boid of flock) {
    let d = dist(boid.position.x, boid.position.y, endZone.x, endZone.y);
    if (d < endZone.radius) {
      count++;
    }
  }
  return count;
}

function logData(flockCenter, distanceToGoal, boidsInZone) {
  let timestamp = sessionActive ? millis() - sessionStartTime : 0;
  
  let dataPoint = {
    timestamp: timestamp,
    participant1_input: sensor1Value,
    participant2_input: sensor2Value,
    participant3_input: sensor3Value,
    align_strength: alignStrength.toFixed(3),
    cohesion_strength: cohesionStrength.toFixed(3),
    separation_strength: separationStrength.toFixed(3),
    flock_center_x: flockCenter.x.toFixed(2),
    flock_center_y: flockCenter.y.toFixed(2),
    distance_to_goal: distanceToGoal.toFixed(2),
    boids_in_zone: boidsInZone,
    goal_x: endZone.x.toFixed(2),
    goal_y: endZone.y.toFixed(2)
  };
  
  dataLog.push(dataPoint);
}

function displayInfo(flockCenter, distanceToGoal, boidsInZone) {
  fill(255);
  noStroke();
  textAlign(LEFT);
  textSize(14);
  
  let y = 80;
  
  // Session status
  text(`Session: ${sessionActive ? 'ACTIVE' : 'INACTIVE'}`, 20, y);
  y += 25;
  
  if (sessionActive) {
    let elapsed = ((millis() - sessionStartTime) / 1000).toFixed(1);
    text(`Time: ${elapsed}s`, 20, y);
    y += 25;
  }
  
  text(`Data Points: ${dataLog.length}`, 20, y);
  y += 35;
  
  // Participant inputs
  fill(participants[1].color);
  text(`P1 : ${sensor1Value} → ${alignStrength.toFixed(2)}`, 20, y);
  y += 20;//(Align)

  fill(participants[2].color);
  text(`P2 : ${sensor2Value} → ${cohesionStrength.toFixed(2)}`, 20, y);
  y += 20;//(Cohesion)

  fill(participants[3].color);
  text(`P3 : ${sensor3Value} → ${separationStrength.toFixed(2)}`, 20, y);
  y += 35;//(Separation)

  // Flock metrics
  fill(255);
  text(`Distance to Goal: ${distanceToGoal.toFixed(0)}px`, 20, y);
  y += 20;
  text(`Boids in Zone: ${boidsInZone}/${flock.length} (${(boidsInZone/flock.length*100).toFixed(1)}%)`, 20, y);
  
  // Draw flock center indicator
  stroke(255, 0, 255);
  strokeWeight(2);
  noFill();
  circle(flockCenter.x, flockCenter.y, 30);
  line(flockCenter.x - 15, flockCenter.y, flockCenter.x + 15, flockCenter.y);
  line(flockCenter.x, flockCenter.y - 15, flockCenter.x, flockCenter.y + 15);
}

function startSession() {
  sessionActive = true;
  sessionStartTime = millis();
  dataLog = [];
  lastDataLogTime = millis();
  console.log("Session started");
}

function endSession() {
  sessionActive = false;
  console.log("Session ended. Total data points:", dataLog.length);
}

function exportData() {
  if (dataLog.length === 0) {
    alert("No data to export. Start a session first!");
    return;
  }
  
  // Create JSON with metadata
  let exportObj = {
    metadata: {
      export_date: new Date().toISOString(),
      session_duration_ms: sessionActive ? millis() - sessionStartTime : (dataLog[dataLog.length - 1]?.timestamp || 0),
      total_data_points: dataLog.length,
      participants: participants
    },
    data: dataLog
  };
  
  let json = JSON.stringify(exportObj, null, 2);
  
  // Download
  let blob = new Blob([json], { type: 'application/json' });
  let url = URL.createObjectURL(blob);
  let a = document.createElement('a');
  a.href = url;
  a.download = `boids_study_${Date.now()}.json`;
  a.click();
  
  console.log("Data exported as JSON!");
}

function randomizeEndZone() {
  let margin = 150;
  endZone.x = random(margin, width - margin);
  endZone.y = random(margin, height - margin);
  endZone.active = true;
  console.log(`New end zone at (${endZone.x.toFixed(0)}, ${endZone.y.toFixed(0)})`);
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}
